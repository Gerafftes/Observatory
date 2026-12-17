//! Independent test decoder for the ADR-110 fixtures and raw recording checks.
//! The binary receives frames through protocol::parse_esp32_frame.

use crate::raw_csi_recording;
use crate::types::Esp32Frame;
use wifi_densepose_hardware::PpduType;

/// Parse an ADR-018 raw CSI frame (magic 0xC511_0001).
///
/// Header layout (authoritative: firmware `csi_collector.c` / ADR-018):
/// magic u32 LE @0, node_id u8 @4, n_antennas u8 @5, n_subcarriers u16 LE
/// @6-7, freq_mhz u32 LE @8-11, sequence u32 LE @12-15, rssi i8 @16,
/// noise_floor i8 @17, PPDU type u8 @18 (ADR-110), flags u8 @19 (ADR-110),
/// I/Q pairs from @20.
///
/// Until issue #1005 this function read `n_subcarriers` from byte 6 alone
/// (an ESP32-C6 HE-SU frame's 256 = 0x0100 LE decoded as 0 — the frame
/// parsed "successfully" with zero subcarriers) and read sequence/rssi/
/// noise at stale offsets 10/14/15 (rssi landed on sequence bytes ⇒ 0).
pub fn parse_esp32_frame(buf: &[u8]) -> Option<Esp32Frame> {
    if buf.len() < 20 {
        return None;
    }
    let magic = u32::from_le_bytes([buf[0], buf[1], buf[2], buf[3]]);
    if magic != 0xC511_0001 {
        return None;
    }

    let node_id = buf[4];
    let n_antennas = buf[5];
    let n_subcarriers = u16::from_le_bytes([buf[6], buf[7]]);
    let freq_mhz_u32 = u32::from_le_bytes([buf[8], buf[9], buf[10], buf[11]]);
    let freq_mhz = u16::try_from(freq_mhz_u32).unwrap_or(0);
    let sequence = u32::from_le_bytes([buf[12], buf[13], buf[14], buf[15]]);
    let rssi_raw = buf[16] as i8;
    let rssi = if rssi_raw > 0 {
        rssi_raw.saturating_neg()
    } else {
        rssi_raw
    };
    let noise_floor = buf[17] as i8;
    let ppdu_type = PpduType::from_byte(buf[18]);

    let iq_start = 20;
    let n_pairs = n_antennas as usize * n_subcarriers as usize;
    let expected_len = iq_start + n_pairs * 2;
    if buf.len() < expected_len {
        return None;
    }

    let (identity,physical) = raw_csi_recording::csi_protocol_metadata(buf).ok()?;
    let validity_mask=physical.and_then(|e|e.mask().ok());
    if validity_mask.as_ref().is_some_and(|mask|mask.len()!=n_pairs) {return None;}
    let q_first = identity.is_some_and(|identity| {
        identity.protocol_version >= raw_csi_recording::CSI_PROTOCOL_VERSION
    });
    let invalid_prefix_pairs = if identity
        .and_then(|identity| identity.quality_flags)
        .is_some_and(|flags| flags & raw_csi_recording::CSI_QUALITY_FIRST_WORD_INVALID != 0)
        || buf[19] & (1 << 5) != 0
    {
        2usize.min(n_pairs)
    } else {
        0
    };
    if invalid_prefix_pairs > 0 && n_pairs < 3 {
        return None;
    }

    let mut amplitudes = Vec::with_capacity(n_pairs);
    let mut phases = Vec::with_capacity(n_pairs);
    for k in 0..n_pairs {
        let first = buf[iq_start + k * 2] as i8 as f64;
        let second = buf[iq_start + k * 2 + 1] as i8 as f64;
        let (i_val, q_val) = if q_first {
            (second, first)
        } else {
            (first, second)
        };
        amplitudes.push((i_val * i_val + q_val * q_val).sqrt());
        phases.push(q_val.atan2(i_val));
    }
    if invalid_prefix_pairs > 0 && validity_mask.is_none() {
        let first_valid_amplitude = amplitudes[2];
        let first_valid_phase = phases[2];
        amplitudes[..invalid_prefix_pairs].fill(first_valid_amplitude);
        phases[..invalid_prefix_pairs].fill(first_valid_phase);
    }

    if let Some(mask)=&validity_mask {
        for (index,valid) in mask.iter().enumerate() {if !valid {amplitudes[index]=0.0;phases[index]=0.0;}}
    }
    Some(Esp32Frame {
        magic,
        node_id,
        n_antennas,
        n_subcarriers,
        freq_mhz,
        sequence,
        rssi,
        noise_floor,
        ppdu_type,
        protocol_version: identity.map(|identity| identity.protocol_version),
        device_callback_started_us: identity.and_then(|identity| identity.callback_started_us),
        driver_rx_timestamp_us: identity.and_then(|identity| identity.driver_rx_timestamp_us),
        quality_flags: identity.and_then(|identity| identity.quality_flags),
        rx_state: identity.and_then(|identity| identity.rx_state),
        antenna_index: identity.and_then(|identity| identity.antenna_index),
        gain_db: identity.and_then(|identity| identity.gain_db),
        csi_config_flags: identity.and_then(|identity| identity.csi_config_flags),
        sync_age_ms: identity.and_then(|identity| identity.sync_age_ms),
        interpolated_prefix_pairs: if validity_mask.is_some() {0} else {invalid_prefix_pairs as u8},
        validity_mask,
        invalid_prefix_pairs: invalid_prefix_pairs as u8,
        amplitudes,
        phases,
    })
}

// ── ADR-110 / issue #1005 tests: live ESP32-C6 HE-LTF frames ────────────────

#[cfg(test)]
mod adr110_tests {
    use super::*;
    use crate::types::NodeState;

    /// Verbatim 532-byte HE-SU UDP payload captured live 2026-06-11 from an
    /// ESP32-C6 (node 12, IDF v5.5): 256 subcarrier bins, byte18=0x01.
    const HE_FRAME_HEX: &str = "010011c50c010001800900005a2d0000d8a9011000000000000000000000f70ef70ef50cf30bf209f108f006ef03ee02ee00eefdeffbeff8f0f7f1f4f2f3f4f1f5f0f7eef8edfaecfdecffeb01ea03ea05e908ea0aeb0deb0fec11ee13f015f216f318f519f71afa1bfd1bff1c021c051b071b0a1a0c190f1811161315161218101a0e1b0c1c091d071e041f0120ff20fc20f91ff71ff41ef11def1cec1be919e717e615e413e311e10edf0cde09dd06dc04dc01dcffdcfbdcf9ddf6def3dff0e0ede2eae4e8e6e6e8e4eae2ebe0eedef1dcf4dbf7dafad9fdd900d903d806d909d90cda0fdc12dc14dd17df1ae11ce31ee520e722e924ed25f127f328f629f929fd2900290329062809270c260e26122516061a00001c201c1f1a211722142411250e260c27082804280129fe29fb28f927f627f426f125ef23ec22ea20e81eea20e81e891b53a82951565d4ffafbfebe9abddb10222aa47b3b371fd2c0860cd4d86ea2f35faccd46b0b66f6ff0050f2da27d1c92f7f8e1017cb545afd3e3fe60db6f478dc85a33b3454cf6df9061194a0a0fc3e0eedf76f1d292cb25c8f541dfcc4109f9f1a34955520ad8ffa3694ac395cbf6c19073a4aefb1ebf47c76730458431805d9f18ff2e81955e8752b29757f66e289f72f8e35309a737547c040444cbda1a81d221d950037ec38fd9d1dd0f56c3dc707a7bbfe66ca5a97ab7cc17d68d38ba43a1806f91f5911a5967e2c9f7f07186";

    /// Verbatim 148-byte HT payload from the same node seconds later:
    /// 64 bins, byte18=0x00.
    const HT_FRAME_HEX: &str = "010011c50c01400080090000662d0000b1a900100000000000000000fcfaf909f013f112f213f212f311f410f511f510f610f510f411f410f411f312f213f214f214f212f313f513f512f611f610f80ef90df90c0000010eff11fe13ff11fe1300000000ff01000001010002000200020204000301040103000400040002ff03ff03fe02fe02fe01fd00edfc03fa000000000000";

    fn unhex(s: &str) -> Vec<u8> {
        (0..s.len())
            .step_by(2)
            .map(|i| u8::from_str_radix(&s[i..i + 2], 16).unwrap())
            .collect()
    }

    #[test]
    fn live_he_su_frame_parses_with_256_subcarriers() {
        let buf = unhex(HE_FRAME_HEX);
        assert_eq!(buf.len(), 532);
        let f = parse_esp32_frame(&buf).expect("532-byte HE frame must parse");
        assert_eq!(f.node_id, 12);
        assert_eq!(f.n_subcarriers, 256);
        assert_eq!(f.amplitudes.len(), 256);
        assert_eq!(f.freq_mhz, 2432);
        assert_eq!(f.sequence, 11610);
        assert_eq!(f.rssi, -40);
        assert_eq!(f.noise_floor, -87);
        assert_eq!(f.ppdu_type, PpduType::HeSu);
    }

    #[test]
    fn live_ht_frame_parses_with_64_subcarriers() {
        let buf = unhex(HT_FRAME_HEX);
        assert_eq!(buf.len(), 148);
        let f = parse_esp32_frame(&buf).expect("148-byte HT frame must parse");
        assert_eq!(f.node_id, 12);
        assert_eq!(f.n_subcarriers, 64);
        assert_eq!(f.amplitudes.len(), 64);
        assert_eq!(f.rssi, -79);
        assert_eq!(f.ppdu_type, PpduType::HtLegacy);
    }

    #[test]
    fn grid_gate_never_mixes_ht_and_he_windows() {
        let he = parse_esp32_frame(&unhex(HE_FRAME_HEX)).unwrap();
        let ht = parse_esp32_frame(&unhex(HT_FRAME_HEX)).unwrap();
        let mut ns = NodeState::new();

        // First frame locks the grid.
        assert!(ns.accept_grid(ht.grid()));
        ns.frame_history.push_back(ht.amplitudes.clone());

        // HE upgrade: accepted, denser grid wins, history re-keyed.
        assert!(ns.accept_grid(he.grid()));
        assert!(ns.frame_history.is_empty(), "upgrade must clear HT history");
        ns.frame_history.push_back(he.amplitudes.clone());

        // Interleaved HT minority frames are rejected from the feature path.
        assert!(!ns.accept_grid(ht.grid()));
        assert_eq!(ns.frame_history.len(), 1, "HT frame must not touch window");

        // Steady-state HE frames keep flowing.
        assert!(ns.accept_grid(he.grid()));
    }

    #[test]
    fn production_decoder_matches_reference_for_recorded_ht_and_he_frames() {
        for fixture in [HT_FRAME_HEX, HE_FRAME_HEX] {
            let packet = unhex(fixture);
            let reference = parse_esp32_frame(&packet).unwrap();
            let current = crate::protocol::parse_esp32_frame(&packet).unwrap();
            assert_eq!(current.node_id, reference.node_id);
            assert_eq!(current.sequence, reference.sequence);
            assert_eq!(current.rssi, reference.rssi);
            assert_eq!(current.n_subcarriers, reference.n_subcarriers);
            assert_eq!(current.ppdu_type, reference.ppdu_type);
            assert_eq!(current.amplitudes, reference.amplitudes);
            assert_eq!(current.phases, reference.phases);
        }
    }
}

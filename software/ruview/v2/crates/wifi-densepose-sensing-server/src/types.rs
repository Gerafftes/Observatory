//! Test-only ADR-110 reference types. The live grid policy is in state.rs.

use std::collections::VecDeque;
use wifi_densepose_hardware::PpduType;

/// ADR-018 ESP32 CSI binary frame header (20 bytes)
#[derive(Debug, Clone)]
#[allow(dead_code)]
pub struct Esp32Frame {
    pub magic: u32,
    pub node_id: u8,
    pub n_antennas: u8,
    /// Subcarrier bin count. u16 since ADR-110: ESP32-C6 HE-LTF frames carry
    /// 256 bins (242 active HE20 tones) — issue #1005. HT frames stay ≤128.
    pub n_subcarriers: u16,
    pub freq_mhz: u16,
    pub sequence: u32,
    pub rssi: i8,
    pub noise_floor: i8,
    /// ADR-110 byte 18: PPDU type the CSI was sampled from (HT-LTF vs
    /// HE-LTF symbol grids are NOT comparable bin-for-bin). Pre-ADR-110
    /// firmware sends 0 ⇒ `PpduType::HtLegacy`.
    pub ppdu_type: PpduType,
    pub protocol_version: Option<u8>,
    pub device_callback_started_us: Option<u64>,
    pub driver_rx_timestamp_us: Option<u32>,
    pub quality_flags: Option<u8>,
    pub rx_state: Option<u8>,
    pub antenna_index: Option<u8>,
    pub gain_db: Option<i8>,
    pub csi_config_flags: Option<u32>,
    pub sync_age_ms: Option<u32>,
    pub validity_mask: Option<Vec<bool>>,
    pub invalid_prefix_pairs: u8,
    pub interpolated_prefix_pairs: u8,
    pub amplitudes: Vec<f64>,
    pub phases: Vec<f64>,
}

impl Esp32Frame {
    /// The (subcarrier-count, PPDU-type) pair identifying which symbol grid
    /// this frame was sampled on. Frames from different grids must never be
    /// mixed in one rolling baseline window (ADR-110 / issue #1005).
    pub fn grid(&self) -> CsiGrid {
        (self.n_subcarriers, self.ppdu_type)
    }
}

/// Subcarrier-grid identity: `(n_subcarriers, ppdu_type)`.
pub type CsiGrid = (u16, PpduType);

/// Legacy two-field grid and the history it resets on a denser frame.
#[derive(Default)]
pub struct NodeState {
    pub frame_history: VecDeque<Vec<f64>>,
    baseline_motion: f64,
    baseline_frames: u64,
    active_grid: Option<CsiGrid>,
}

impl NodeState {
    pub fn new() -> Self {
        Self::default()
    }

    /// ADR-110 / issue #1005 grid gate: decide whether a frame on `grid`
    /// may enter this node's feature path, and update `active_grid`.
    ///
    /// Returns `true` to accept. On a grid *upgrade* (more subcarriers than
    /// the current grid — e.g. first HE-SU 256-bin frame after HT 64-bin
    /// history) the rolling amplitude history and motion baseline are
    /// cleared so HT and HE symbol grids are never mixed in one window.
    /// Sparser-grid frames (the ~16% HT minority a C6 keeps emitting) are
    /// rejected from the feature path.
    pub fn accept_grid(&mut self, grid: CsiGrid) -> bool {
        match self.active_grid {
            None => {
                self.active_grid = Some(grid);
                true
            }
            Some(active) if active == grid => true,
            Some((active_n, _)) if grid.0 > active_n => {
                // Denser grid wins: re-key the window and re-warm baselines.
                self.active_grid = Some(grid);
                self.frame_history.clear();
                self.baseline_motion = 0.0;
                self.baseline_frames = 0;
                true
            }
            Some(_) => false,
        }
    }
}

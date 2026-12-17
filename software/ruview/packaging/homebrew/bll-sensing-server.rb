# Local offline source recipe; not a released tap formula or verified bottle.
require "uri"

class BllSensingServer < Formula
  desc "BLL sensing server and its bound Observatory UI"
  homepage "https://github.com/Gerafftes/Observatory"
  url "file://#{URI::DEFAULT_PARSER.escape(File.expand_path(ENV.fetch("HOMEBREW_BLL_SOURCE_ARCHIVE", File.join(__dir__, "bll-sensing-server.tar"))))}"
  version "0.3.3-snapshot.b1fac49838338a39"
  sha256 "80b10f4c8f4451a294bfa9a748f99af9e5886a14abe009f9859677669ae8fa7a"
  license all_of: ["PolyForm-Noncommercial-1.0.0", "MIT"]
  depends_on "rustup" => :build
  env :std

  def install
    ENV["RUSTUP_AUTO_INSTALL"] = "0"
    ENV["CARGO_NET_OFFLINE"] = "true"
    ENV["CARGO_BUILD_JOBS"] = "1"
    ENV["CARGO_TARGET_DIR"] = (buildpath/"target").to_s
    # `run` requires an existing toolchain; it does not install one.
    rust_version = Utils.safe_popen_read("rustup", "run", "1.89", "rustc", "--version").split[1]
    odie "An existing Rust 1.89.0 toolchain is required" unless rust_version == "1.89.0"
    cd "v2" do
      system "rustup", "run", "1.89", "cargo", "build", "--release", "--frozen", "--offline",
             "-p", "wifi-densepose-sensing-server", "--bin", "sensing-server", "--no-default-features"
    end
    system "sh", "packaging/bll/stage.sh", prefix.to_s, (buildpath/"target/release/sensing-server").to_s
  end

  def caveats
    "Start bll-sensing-server manually with the BLL_* paths and your own credentials. See #{libexec}/bll-sensing-server/README.md."
  end

  test do
    %w[index.html observatory.html pose-fusion.html viz.html fonts/DepartureMono-Regular.woff2].each do |asset|
      assert_path_exists libexec/"bll-sensing-server/ui"/asset
    end
    output = IO.popen([(bin/"bll-sensing-server").to_s, "--help"], &:read)
    assert_predicate $?, :success?
    assert_match "WiFi-DensePose", output
  end
end

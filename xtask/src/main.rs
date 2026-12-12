//! `cargo xtask <command>`: build tasks that run on the Mac.
//!
//! - `build`: kernel ELF → flat Image → gzip → + device tree → Android boot image.
//! - `boot`:  build, then `fastboot boot` it (the image lives in RAM only).
//! - `run`:   build, boot, wait until our OS restarts the phone into Android, print its log.
//! - `check`: format check, clippy for the Mac and the phone, unit tests.

mod arm64;
mod bootimg;
mod flat;
mod phone;

use std::error::Error;
use std::io::Write;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::{env, fs};

use flate2::Compression;
use flate2::write::GzEncoder;

type Result<T = ()> = std::result::Result<T, Box<dyn Error>>;

const TARGET: &str = "aarch64-unknown-none";
const PAGE_SIZE: u32 = 4096;
const DTB_GAP: u64 = (cheeseburger::DTB_ADDR - cheeseburger::KERNEL_LOAD_ADDR) as u64;

fn main() {
    let command = env::args().nth(1).unwrap_or_default();
    let result = match command.as_str() {
        "build" => build().map(|path| println!("{}", path.display())),
        "boot" => boot(),
        "run" => run_on_phone(),
        "check" => check(),
        _ => Err("usage: cargo xtask build | boot | run | check".into()),
    };
    if let Err(e) = result {
        eprintln!("error: {e}");
        std::process::exit(1);
    }
}

fn root() -> PathBuf {
    Path::new(env!("CARGO_MANIFEST_DIR"))
        .parent()
        .unwrap()
        .to_path_buf()
}

fn run(cmd: &mut Command) -> Result {
    let status = cmd.status().map_err(|e| format!("{cmd:?}: {e}"))?;
    if !status.success() {
        return Err(format!("{cmd:?} failed: {status}").into());
    }
    Ok(())
}

fn cargo() -> Command {
    let mut cmd = Command::new(env::var("CARGO").unwrap_or_else(|_| "cargo".into()));
    cmd.current_dir(root());
    cmd
}

fn build() -> Result<PathBuf> {
    let root = root();
    run(cargo().args(["build", "--release", "--package", "kernel", "--target", TARGET]))?;

    let elf = fs::read(root.join("target").join(TARGET).join("release/kernel"))?;
    let image = flat::from_elf(&elf, cheeseburger::KERNEL_LOAD_ADDR as u64)?;
    let header = arm64::parse(&image)?;
    if header.image_size >= DTB_GAP {
        return Err(format!(
            "kernel needs {:#x} bytes, more than the {DTB_GAP:#x} before the device tree",
            header.image_size
        )
        .into());
    }

    let out = root.join("target/os");
    fs::create_dir_all(&out)?;
    let dtb = out.join("cheeseburger.dtb");
    run(Command::new("dtc")
        .args(["-I", "dts", "-O", "dtb", "-o"])
        .arg(&dtb)
        .arg(root.join("crates/board/cheeseburger/cheeseburger.dts")))?;

    let mut gz = GzEncoder::new(Vec::new(), Compression::best());
    gz.write_all(&image)?;
    let mut kernel = gz.finish()?;
    kernel.extend_from_slice(&fs::read(&dtb)?);

    let boot = bootimg::BootImage {
        kernel: &kernel,
        ramdisk: &[0; 16],
        cmdline: "",
        page_size: PAGE_SIZE,
    };
    let path = out.join("boot.img");
    fs::write(&path, boot.to_bytes())?;
    fs::write(out.join("Image"), &image)?;
    eprintln!(
        "Image {} bytes (needs {:#x} in RAM), gzip+dtb {} bytes -> {}",
        image.len(),
        header.image_size,
        kernel.len(),
        path.display()
    );
    Ok(path)
}

fn boot() -> Result {
    let image = build()?;
    phone::enter_fastboot()?;
    phone::boot(&image)
}

fn run_on_phone() -> Result {
    boot()?;
    let log = phone::previous_log()?;
    let path = root().join("target/os/last-log.txt");
    fs::write(&path, &log)?;
    println!("{log}");
    eprintln!("(saved to {})", path.display());
    Ok(())
}

fn check() -> Result {
    run(cargo().args(["fmt", "--all", "--check"]))?;
    run(cargo().args([
        "clippy",
        "--workspace",
        "--exclude",
        "kernel",
        "--all-targets",
        "--",
        "-D",
        "warnings",
    ]))?;
    run(cargo().args([
        "clippy",
        "--package",
        "kernel",
        "--target",
        TARGET,
        "--",
        "-D",
        "warnings",
    ]))?;
    run(cargo().args(["test", "--workspace", "--exclude", "kernel"]))
}

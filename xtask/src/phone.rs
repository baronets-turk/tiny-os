//! Talking to the phone over USB: adb while Android runs, fastboot in the bootloader.

use std::path::Path;
use std::process::Command;
use std::thread::sleep;
use std::time::{Duration, Instant};

use crate::Result;

const POLL: Duration = Duration::from_secs(2);

/// Where Android shows the log of the previous boot.
const PREVIOUS_LOG: &str = "/sys/fs/pstore/console-ramoops-0";

/// Runs `cmd` and returns its standard output if it succeeded.
fn output(cmd: &mut Command) -> Option<String> {
    let out = cmd.output().ok()?;
    out.status
        .success()
        .then(|| String::from_utf8_lossy(&out.stdout).into_owned())
}

fn adb() -> Command {
    let mut cmd = Command::new("adb");
    cmd.arg("-d");
    cmd
}

fn wait_until<T>(what: &str, timeout: Duration, mut probe: impl FnMut() -> Option<T>) -> Result<T> {
    let started = Instant::now();
    loop {
        if let Some(value) = probe() {
            return Ok(value);
        }
        if started.elapsed() > timeout {
            return Err(format!("timed out after {}s waiting for {what}", timeout.as_secs()).into());
        }
        sleep(POLL);
    }
}

fn in_fastboot() -> bool {
    output(Command::new("fastboot").arg("devices")).is_some_and(|s| !s.trim().is_empty())
}

/// Gets the phone into the bootloader's fastboot mode, from Android if needed.
pub fn enter_fastboot() -> Result {
    if in_fastboot() {
        return Ok(());
    }
    let state = output(adb().arg("get-state")).unwrap_or_default();
    if state.trim() != "device" {
        return Err("the phone is neither in fastboot nor in Android on USB".into());
    }
    eprintln!("phone: rebooting into fastboot");
    crate::run(adb().args(["reboot", "bootloader"]))?;
    wait_until("fastboot", Duration::from_secs(60), || {
        in_fastboot().then_some(())
    })
}

/// Starts `image` from RAM.
pub fn boot(image: &Path) -> Result {
    crate::run(Command::new("fastboot").arg("boot").arg(image))
}

/// Waits for Android to come back and returns the log our OS left in RAM.
pub fn previous_log() -> Result<String> {
    eprintln!("phone: waiting for our OS to restart into Android");
    wait_until("Android with root", Duration::from_secs(240), || {
        output(adb().args(["shell", "su", "-c", &format!("cat {PREVIOUS_LOG}")]))
    })
}

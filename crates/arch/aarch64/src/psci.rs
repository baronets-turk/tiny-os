//! PSCI, the Power State Coordination Interface: how an arm64 OS asks the firmware
//! underneath it to switch CPUs on and off, power down, or restart the machine.
//!
//! The call is an `smc` ("secure monitor call") instruction: like a system call, but
//! from the kernel down into the firmware. The function number goes in `x0`.
//! Numbers from Arm's PSCI specification (DEN0022); the phone's device tree says
//! `arm,psci-1.0` with `method = "smc"`.

/// PSCI function number of `PSCI_VERSION`.
pub const PSCI_VERSION: u32 = 0x8400_0000;

/// PSCI function number of `SYSTEM_RESET`.
pub const SYSTEM_RESET: u32 = 0x8400_0009;

/// Asks the firmware for its PSCI version: major in bits 31..16, minor in 15..0.
pub fn version() -> u32 {
    call(PSCI_VERSION) as u32
}

/// Restarts the whole phone.
pub fn system_reset() -> ! {
    call(SYSTEM_RESET);
    crate::halt()
}

#[cfg(target_arch = "aarch64")]
fn call(function: u32) -> u64 {
    let mut x0 = function as u64;
    unsafe {
        core::arch::asm!(
            "smc #0",
            inout("x0") x0,
            out("x1") _, out("x2") _, out("x3") _,
            options(nomem, nostack)
        )
    };
    x0
}

#[cfg(not(target_arch = "aarch64"))]
fn call(_function: u32) -> u64 {
    unimplemented!("only on arm64")
}

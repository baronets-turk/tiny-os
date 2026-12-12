//! Operations that need an arm64 instruction Rust has no name for.
#![no_std]

pub mod counter;
pub mod psci;

/// Stops this CPU for good, sleeping between events instead of spinning.
pub fn halt() -> ! {
    loop {
        #[cfg(target_arch = "aarch64")]
        unsafe {
            core::arch::asm!("wfe", options(nomem, nostack))
        }
    }
}

//! Small CPU operations that need an instruction Rust has no name for.

/// Stops this CPU for good, sleeping between events instead of spinning.
pub fn halt() -> ! {
    loop {
        unsafe { core::arch::asm!("wfe", options(nomem, nostack)) }
    }
}

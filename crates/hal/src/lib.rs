//! Hardware-abstraction layer: the traits that sit between drivers and the rest of the OS.
//!
//! A driver implements a trait from here; code that needs the hardware asks for the trait,
//! never for the driver. That keeps drivers independent and lets them move out of the
//! kernel later without changing their users.
#![no_std]

pub mod display;
pub mod mmio;

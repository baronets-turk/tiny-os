//! A "simple framebuffer": a block of RAM the display engine shows on the panel.
//!
//! The bootloader switched the display on and pointed it at this memory, so drawing
//! needs no display driver at all: we write pixels, the display engine reads them.
#![cfg_attr(not(test), no_std)]

use core::ptr::write_volatile;
use hal::display::{Framebuffer, Rgb};

/// Where a framebuffer lives and how its memory is laid out.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub struct Layout {
    /// Physical address of the top-left pixel.
    pub base: usize,
    /// Visible width in pixels.
    pub width: usize,
    /// Visible height in pixels.
    pub height: usize,
    /// Bytes from the start of one row to the start of the next.
    pub stride: usize,
}

impl Layout {
    /// Byte offset of pixel (`x`, `y`) from `base`, for 4-byte pixels.
    pub const fn offset(&self, x: usize, y: usize) -> usize {
        y * self.stride + x * 4
    }
}

/// Packs a colour as an `a8r8g8b8` pixel: a 32-bit word `0xAARRGGBB`.
///
/// In little-endian memory its bytes are B, G, R, A.
pub const fn a8r8g8b8(color: Rgb) -> u32 {
    0xFF00_0000 | (color.r as u32) << 16 | (color.g as u32) << 8 | color.b as u32
}

/// A framebuffer in `a8r8g8b8` format left behind by the bootloader.
pub struct SimpleFramebuffer {
    layout: Layout,
}

impl SimpleFramebuffer {
    /// Takes over the framebuffer described by `layout`.
    ///
    /// # Safety
    /// The whole area `base .. base + height * stride` must be framebuffer memory that
    /// nothing else uses, and `base` and `stride` must be multiples of 4.
    pub const unsafe fn new(layout: Layout) -> Self {
        Self { layout }
    }
}

impl Framebuffer for SimpleFramebuffer {
    fn width(&self) -> usize {
        self.layout.width
    }

    fn height(&self) -> usize {
        self.layout.height
    }

    fn put_pixel(&mut self, x: usize, y: usize, color: Rgb) {
        if x >= self.layout.width || y >= self.layout.height {
            return;
        }
        let addr = self.layout.base + self.layout.offset(x, y);
        unsafe { write_volatile(addr as *mut u32, a8r8g8b8(color)) }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn pixel_is_packed_as_argb() {
        assert_eq!(a8r8g8b8(Rgb::new(0x12, 0x34, 0x56)), 0xFF12_3456);
    }

    #[test]
    fn little_endian_bytes_are_b_g_r_a() {
        let bytes = a8r8g8b8(Rgb::new(1, 2, 3)).to_le_bytes();
        assert_eq!(bytes, [3, 2, 1, 0xFF]);
    }

    #[test]
    fn offset_uses_stride_not_width() {
        let l = Layout {
            base: 0,
            width: 1080,
            height: 1920,
            stride: 4320,
        };
        assert_eq!(l.offset(0, 1), 4320);
        assert_eq!(l.offset(1079, 1919), 1919 * 4320 + 1079 * 4);
    }

    #[test]
    fn writes_land_at_the_right_address() {
        let mut mem = vec![0u32; 3 * 4];
        let layout = Layout {
            base: mem.as_mut_ptr() as usize,
            width: 2,
            height: 3,
            stride: 16,
        };
        let mut fb = unsafe { SimpleFramebuffer::new(layout) };
        fb.put_pixel(1, 2, Rgb::new(255, 0, 0));
        fb.put_pixel(5, 0, Rgb::new(0, 255, 0));
        assert_eq!(mem[2 * 4 + 1], 0xFFFF_0000);
        assert_eq!(mem.iter().filter(|&&p| p != 0).count(), 1);
    }
}

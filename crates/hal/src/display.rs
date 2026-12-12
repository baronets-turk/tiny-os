//! Displays: something with a grid of pixels we can paint.

/// A colour with 8 bits per channel.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub struct Rgb {
    /// Red, 0..=255.
    pub r: u8,
    /// Green, 0..=255.
    pub g: u8,
    /// Blue, 0..=255.
    pub b: u8,
}

impl Rgb {
    /// Builds a colour from its red, green and blue parts.
    pub const fn new(r: u8, g: u8, b: u8) -> Self {
        Self { r, g, b }
    }
}

/// A rectangle of pixels a driver lets us paint.
pub trait Framebuffer {
    /// Width in pixels.
    fn width(&self) -> usize;

    /// Height in pixels.
    fn height(&self) -> usize;

    /// Paints one pixel. Coordinates outside the surface are ignored.
    fn put_pixel(&mut self, x: usize, y: usize, color: Rgb);
}

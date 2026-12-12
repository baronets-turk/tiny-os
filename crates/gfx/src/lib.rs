//! Drawing primitives that work on any [`Framebuffer`], real or in memory.
#![cfg_attr(not(test), no_std)]

use hal::display::{Framebuffer, Rgb};

/// A rectangle on the screen, in pixels.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub struct Rect {
    /// Left edge.
    pub x: usize,
    /// Top edge.
    pub y: usize,
    /// Width.
    pub w: usize,
    /// Height.
    pub h: usize,
}

impl Rect {
    /// Builds a rectangle from its top-left corner and size.
    pub const fn new(x: usize, y: usize, w: usize, h: usize) -> Self {
        Self { x, y, w, h }
    }
}

/// Paints the whole surface with one colour.
pub fn clear(fb: &mut impl Framebuffer, color: Rgb) {
    let all = Rect::new(0, 0, fb.width(), fb.height());
    fill_rect(fb, all, color);
}

/// Paints a rectangle, clipped to the surface.
pub fn fill_rect(fb: &mut impl Framebuffer, rect: Rect, color: Rgb) {
    let right = rect.x.saturating_add(rect.w).min(fb.width());
    let bottom = rect.y.saturating_add(rect.h).min(fb.height());
    for y in rect.y..bottom {
        for x in rect.x..right {
            fb.put_pixel(x, y, color);
        }
    }
}

/// How [`draw_bits`] shows a number.
#[derive(Clone, Copy, Debug)]
pub struct BitStyle {
    /// Side of one square, in pixels.
    pub cell: usize,
    /// Empty space between squares, in pixels.
    pub gap: usize,
    /// Colour of a 1 bit.
    pub one: Rgb,
    /// Colour of a 0 bit.
    pub zero: Rgb,
}

/// Draws `value` as 32 squares in a row, the highest bit on the left.
///
/// This is our first "printf": before we have a font, a row of lit and dark
/// squares is enough to read a register on the phone's screen.
pub fn draw_bits(fb: &mut impl Framebuffer, x: usize, y: usize, value: u32, style: BitStyle) {
    for i in 0..32 {
        let bit = (value >> (31 - i)) & 1;
        let color = if bit == 1 { style.one } else { style.zero };
        let left = x + i * (style.cell + style.gap) + (i / 8) * style.gap * 2;
        fill_rect(fb, Rect::new(left, y, style.cell, style.cell), color);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    struct Canvas {
        w: usize,
        h: usize,
        px: Vec<Rgb>,
    }

    impl Canvas {
        fn new(w: usize, h: usize) -> Self {
            Self {
                w,
                h,
                px: vec![BLACK; w * h],
            }
        }

        fn at(&self, x: usize, y: usize) -> Rgb {
            self.px[y * self.w + x]
        }
    }

    impl Framebuffer for Canvas {
        fn width(&self) -> usize {
            self.w
        }

        fn height(&self) -> usize {
            self.h
        }

        fn put_pixel(&mut self, x: usize, y: usize, color: Rgb) {
            if x < self.w && y < self.h {
                self.px[y * self.w + x] = color;
            }
        }
    }

    const BLACK: Rgb = Rgb::new(0, 0, 0);
    const RED: Rgb = Rgb::new(255, 0, 0);
    const WHITE: Rgb = Rgb::new(255, 255, 255);

    #[test]
    fn clear_paints_every_pixel() {
        let mut c = Canvas::new(4, 3);
        clear(&mut c, RED);
        assert!(c.px.iter().all(|&p| p == RED));
    }

    #[test]
    fn fill_rect_is_clipped_to_the_surface() {
        let mut c = Canvas::new(4, 4);
        fill_rect(&mut c, Rect::new(2, 2, 10, 10), RED);
        assert_eq!(c.at(1, 1), BLACK);
        assert_eq!(c.at(2, 2), RED);
        assert_eq!(c.at(3, 3), RED);
    }

    #[test]
    fn fill_rect_far_outside_draws_nothing() {
        let mut c = Canvas::new(4, 4);
        fill_rect(&mut c, Rect::new(usize::MAX, 0, 5, 5), RED);
        assert!(c.px.iter().all(|&p| p == BLACK));
    }

    #[test]
    fn draw_bits_puts_the_high_bit_first() {
        let style = BitStyle {
            cell: 1,
            gap: 0,
            one: WHITE,
            zero: RED,
        };
        let mut c = Canvas::new(32, 1);
        draw_bits(&mut c, 0, 0, 0x8000_0001, style);
        assert_eq!(c.at(0, 0), WHITE);
        assert_eq!(c.at(1, 0), RED);
        assert_eq!(c.at(30, 0), RED);
        assert_eq!(c.at(31, 0), WHITE);
    }

    #[test]
    fn draw_bits_groups_bytes_with_wider_gaps() {
        let style = BitStyle {
            cell: 2,
            gap: 1,
            one: WHITE,
            zero: RED,
        };
        let mut c = Canvas::new(200, 2);
        draw_bits(&mut c, 0, 0, 0xFF00_0000, style);
        assert_eq!(c.at(7 * 3, 0), WHITE);
        assert_eq!(c.at(8 * 3, 0), BLACK);
        assert_eq!(c.at(8 * 3 + 2, 0), RED);
    }
}

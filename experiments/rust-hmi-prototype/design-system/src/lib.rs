//! Reusable visual foundations for the Rust HMI prototype.

mod containers;
mod page;
mod primitives;
mod theme;
mod tokens;

pub use containers::{Card, SurfaceStyle, surface};
pub use page::Page;
pub use primitives::{row, stack};
pub use theme::apply_theme;
pub use tokens::{
    CardTokens, ColorTokens, Density, DesignTokens, PageTokens, ShellTokens, Space, SpacingTokens,
    StatusTokens, TypographyTokens,
};

/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

// Use the single SaifCord app icon from the main browser assets.
import iconBase64 from "file://../../../browser/SaifCord.png?base64";

export const SAIFCORD_LOGO = `data:image/png;base64,${iconBase64}`;

// Compatibility alias for any remaining upstream imports.
/** @deprecated Use SAIFCORD_LOGO. */
export const SAUDICORD_LOGO = SAIFCORD_LOGO;
/** @deprecated Use SAIFCORD_LOGO. */
export const ESHARQ_LOGO = SAIFCORD_LOGO;

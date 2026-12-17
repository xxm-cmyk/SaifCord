/*
 * Vencord, a modification for Discord's desktop app
 * Copyright (c) 2022 Vendicated and contributors
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with this program.  If not, see <https://www.gnu.org/licenses/>.
*/

import { IpcEvents } from "@shared/IpcEvents";
import { ipcMain } from "electron";

import gitRemote from "~git-remote";

import { serializeErrors } from "./common";

if (!IS_UPDATER_DISABLED) {
    // Standalone SaifCord Desktop is updated only through verified .sf packages.
    // The generic HTTP updater expects desktop.asar and would overwrite the
    // wrong payload, so do not register it for this client type.
    if (IS_STANDALONE && IS_DISCORD_DESKTOP) {
        ipcMain.handle(IpcEvents.GET_REPO, serializeErrors(() => "https://github.com/xxm-cmyk/SaifCord"));
        ipcMain.handle(IpcEvents.GET_UPDATES, serializeErrors(() => []));
        require("./sf");
    } else {
        require(IS_STANDALONE ? "./http" : "./git");
    }
} else {
    ipcMain.handle(IpcEvents.GET_REPO, serializeErrors(() => `https://github.com/${gitRemote}`));
    ipcMain.handle(IpcEvents.GET_UPDATES, serializeErrors(() => []));
}

import Folder from '@lucide/svelte/icons/folder';
import BookOpen from '@lucide/svelte/icons/book-open';
import Code from '@lucide/svelte/icons/code';
import GraduationCap from '@lucide/svelte/icons/graduation-cap';
import Briefcase from '@lucide/svelte/icons/briefcase';
import Music from '@lucide/svelte/icons/music';
import Film from '@lucide/svelte/icons/film';
import Gamepad from '@lucide/svelte/icons/gamepad-2';
import ShoppingCart from '@lucide/svelte/icons/shopping-cart';
import Plane from '@lucide/svelte/icons/plane';
import Heart from '@lucide/svelte/icons/heart';
import Star from '@lucide/svelte/icons/star';
import Newspaper from '@lucide/svelte/icons/newspaper';
import Flask from '@lucide/svelte/icons/flask-conical';
import Palette from '@lucide/svelte/icons/palette';
import Wrench from '@lucide/svelte/icons/wrench';
import House from '@lucide/svelte/icons/house';
import Coffee from '@lucide/svelte/icons/coffee';

export const FOLDER_ICONS = {
    folder: Folder, 'book-open': BookOpen, code: Code, 'graduation-cap': GraduationCap,
    briefcase: Briefcase, music: Music, film: Film, gamepad: Gamepad,
    'shopping-cart': ShoppingCart, plane: Plane, heart: Heart, star: Star,
    newspaper: Newspaper, flask: Flask, palette: Palette, wrench: Wrench,
    house: House, coffee: Coffee,
};

export type FolderIconName = keyof typeof FOLDER_ICONS;
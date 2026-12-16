import { saveFile, loadFile, deleteFile } from './storage/files';

const KEY = 'background';
export const custom = $state({ url: null as string | null });

function setFile(file?: Blob) {
    if (custom.url) URL.revokeObjectURL(custom.url);
    custom.url = file ? URL.createObjectURL(file) : null;
}

export async function loadCustomBackground() {
    setFile(await loadFile(KEY));
}

export async function setCustomBackground(file: File) {
    await saveFile(KEY, file);
    setFile(file);
}

export async function removeCustomBackground() {
    await deleteFile(KEY);
    setFile();
}
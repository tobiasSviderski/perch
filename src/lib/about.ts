// Facts shown in Settings › About.

// Where "Suggest a feature / Report a problem" goes. Empty until Perch has a
// public page (for example its GitHub issues); the button hides while empty.
export const FEEDBACK_URL = 'https://github.com/tobiasSviderski/perch/issues';

export const version = () => browser.runtime.getManifest().version;

// Plain details to paste into a report, so problems can be reproduced.
export function reportDetails(extra: Record<string, string | number> = {}) {
    const lines = {
        Perch: version(),
        Browser: navigator.userAgent,
        Screen: `${innerWidth}×${innerHeight}`,
        ...extra,
    };
    return Object.entries(lines)
        .map(([k, v]) => `${k}: ${v}`)
        .join('\n');
}

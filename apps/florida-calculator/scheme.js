// Interlace picks light or dark from a class or attribute, never from the system setting (plain-HTML gap, see
// docs/interlace-feedback.md). The calculator is light on purpose: a calm, plain page for home buyers (spec 10).
document.documentElement.setAttribute('data-scheme', 'light');

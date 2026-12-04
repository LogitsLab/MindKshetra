# Meditation audio credits

Sleep beds are HoliznaCC0, Free Music Archive, dedicated CC0 1.0. Files are
transcoded to AAC and served from `public/audio/meditation/`. They are not
bundled in the Expo binary.

| File | Track | Duration | Source |
|------|-------|----------|--------|
| `holizna-20-min-1.m4a` | 20 Minute Meditation 1 | 1280s | https://freemusicarchive.org/music/holiznacc0/space-sleep-meditation/20-minute-meditation-1/ |
| `holizna-20-min-2.m4a` | 20 Minute Meditation 2 | 1203s | https://freemusicarchive.org/music/holiznacc0/space-sleep-meditation/20-minute-meditation-2/ |
| `holizna-rain-sleep.m4a` | Rain Sleep Meditation | 876s | https://freemusicarchive.org/music/holiznacc0/space-sleep-meditation/rain-sleep-meditation/ |
| `holizna-cosmic-waves.m4a` | Cosmic Waves | 1985s | https://freemusicarchive.org/music/holiznacc0/space-sleep-meditation/cosmic-waves/ |

Sitting-course drone, bowls, rain, and the soft bell remain the original beds
under `public/audio/ambient/`. UCLA Mindful, Free Mindfulness, Pixabay, MindPod,
and Longgame are not shipped.

## Background flute

`public/audio/flute/kiran-baral-krishna-theme.m4a` is the site-wide background
flute (design: Sound › A). It is Kiran Baral's flute cover "Krish Theme ·
Krishna Theme · Shri Krishna Govinda Hare Murari", the 2:02 clip MindKshetra
chose, used with his permission (confirmed by the MindKshetra team on
4 Dec 2026). Kiran Baral: https://www.instagram.com/kiranbaralofficial/

**This recording is not covered by the project's AGPL-3.0 licence.** It is
used here with the artist's permission; forks and other projects need their
own permission to use it.

The file is the clip as supplied, encoded to AAC (128 kbps). Its loudness is
set to match the earlier alaap (−13.4 LUFS), so the Low, Medium and High steps
sound as they did, and 10 ms and 50 ms fades at its two edges keep the loop
from clicking. The app plays the same file.

`public/audio/flute/bhupali-alaap.m4a`, the original alaap in Raag Bhupali
synthesised for MindKshetra by `scripts/audio/make-flute.py` (AGPL-3.0), is
kept as a spare. To go back to it, point `FLUTE_SRC` in `lib/audio/flute.ts`
at it.

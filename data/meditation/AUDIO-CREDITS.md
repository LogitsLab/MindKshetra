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

`public/audio/flute/bhupali-alaap.m4a` is the site-wide background flute
(design: Sound › A). It is an original two-minute alaap in Raag Bhupali over a
tanpura drone, synthesised for MindKshetra by `scripts/audio/make-flute.py` and
shared under the project's AGPL-3.0 licence. No third-party recording is used.

The flute cover linked in the design brief (Kiran Baral, YouTube) is not
shipped: it is a copyrighted recording and its channel does not permit reuse.
To use a licensed recording instead, add the file under `public/audio/flute/`,
point `FLUTE_SRC` in `lib/audio/flute.ts` at it, and credit it here.

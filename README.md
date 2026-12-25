# CodeAlpha_MusicPlayer

A modern, interactive, and responsive music player built using HTML, CSS, and vanilla JavaScript for the CodeAlpha Frontend Development Internship (Task 4).

## Features

- **Playback Controls:** Play, Pause, Previous, Next, Shuffle, and Repeat (All / One / Off).
- **Built-in Music Tracks:** 5 instrumental tracks generated using the Web Audio API, allowing offline playback without external audio links.
- **Add Audio:** Upload and play your own local `.mp3`, `.wav`, or `.ogg` audio files.
- **Live Audio Visualizer:** Real-time audio visualization with Bars and Wave modes.
- **Interactive Seek Bar:** Navigate through tracks using a progress bar with hover timestamp previews and elapsed/total duration.
- **Volume Control:** Adjustable volume slider, mute/unmute toggle, and dynamic percentage display.
- **Audio Equalizer:** Web Audio API equalizer presets including Flat, Bass, Vocal, and Warm.
- **Playback Speed:** Adjustable playback speed from 0.75× to 1.5×.
- **Sleep Timer:** Automatically stop playback after a selected duration.
- **Vinyl Album Art:** Rotating vinyl-style album artwork with an ambient background matching each track.
- **Searchable Playlist:** Search tracks, manage Favorites, and access saved favorites through a dedicated tab.
- **Autoplay:** Automatically play the next track when the current track finishes.
- **Theme Toggle:** Switch between dark and light themes, with preferences saved in `localStorage`.

## Keyboard Shortcuts

| Key | Action |
| --- | --- |
| `Space` | Play / Pause |
| `←` / `→` | Seek backward / forward 5 seconds |
| `N` / `P` | Next / Previous track |
| `M` | Mute / Unmute |
| `S` | Toggle Shuffle |
| `R` | Cycle Repeat mode |

## Technologies Used

- **HTML5** – Structure and layout of the music player.
- **CSS3** – Styling, responsive design, animations, and themes.
- **JavaScript (Vanilla JS)** – Playback controls, playlist management, and interactive functionality.
- **Web Audio API** – Audio generation, visualization, and equalizer effects.
- **LocalStorage** – Saving user preferences and favorite tracks.

## Getting Started

1. Clone or download this repository.
2. Open the project folder in Visual Studio Code.
3. Open `index.html` in a modern web browser.
4. Click the Play button to start listening to the built-in instrumental tracks.
5. Use the Add Audio button to upload and play your own music files.

**Note:** The built-in instrumental tracks work offline. User-uploaded audio files can also be played locally without uploading them to a server.

## Project Structure

```text
CodeAlpha_MusicPlayer/
│
├── index.html
├── style.css
└── script.js
```

- `index.html` – Music player structure and interface.
- `style.css` – Styling, responsive layout, themes, and animations.
- `script.js` – Audio playback, visualizer, playlist, equalizer, and interactive functionality.

## Internship Information

**Internship:** CodeAlpha Frontend Development Internship

**Task:** Task 4 – Music Player

**Project Type:** Frontend Web Development

---

Developed as part of the CodeAlpha Frontend Development Internship.

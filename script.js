const SUPABASE_URL = 'YOUR_SUPABASE_URL';
const SUPABASE_KEY = 'YOUR_SUPABASE_KEY';

let playlist = [];
let currentSongIndex = -1;
let ytPlayer = null;
let isPlaying = false;
let repeatMode = 'off'; // 'off', 'all', 'one'
let progressInterval = null;

const playBtn = document.getElementById('playBtn');
const prevBtn = document.getElementById('prevBtn');
const nextBtn = document.getElementById('nextBtn');
const repeatBtn = document.getElementById('repeatBtn');
const progressBar = document.getElementById('progressBar');
const progressBarContainer = document.getElementById('progressBarContainer');
const currentTimeEl = document.getElementById('currentTime');
const totalTimeEl = document.getElementById('totalTime');
const currentTitle = document.getElementById('currentTitle');
const currentAlbumArt = document.getElementById('currentAlbumArt');
const playlistBody = document.getElementById('playlistBody');
const equalizer = document.getElementById('equalizer');

// Generate Equalizer Bars
function initEqualizer() {
    for (let i = 0; i < 20; i++) {
        const bar = document.createElement('div');
        bar.className = 'eq-bar';
        bar.style.animationDelay = `${Math.random() * 0.5}s`;
        bar.style.height = `${Math.random() * 80 + 20}%`;
        equalizer.appendChild(bar);
    }
}

window.onYouTubeIframeAPIReady = function () {
    ytPlayer = new YT.Player('youtube-player', {
        height: '0', width: '0',
        playerVars: { autoplay: 0, controls: 0, disablekb: 1, fs: 0, modestbranding: 1, rel: 0 },
        events: { 'onReady': onPlayerReady, 'onStateChange': onPlayerStateChange }
    });
    initEqualizer();
};

function onPlayerReady(event) { console.log('Player Ready'); }

function onPlayerStateChange(event) {
    if (event.data === YT.PlayerState.PLAYING) {
        isPlaying = true;
        updatePlayButton();
        startProgressTracking();
        toggleAnimations(true);
    } else if (event.data === YT.PlayerState.PAUSED) {
        isPlaying = false;
        updatePlayButton();
        stopProgressTracking();
        toggleAnimations(false);
    } else if (event.data === YT.PlayerState.ENDED) {
        handleRepeat();
    }
}

function toggleAnimations(play) {
    const state = play ? 'running' : 'paused';
    currentAlbumArt.style.animationPlayState = state;
    document.querySelectorAll('.eq-bar').forEach(bar => bar.style.animationPlayState = state);
    equalizer.classList.toggle('active', play);
}

document.addEventListener('DOMContentLoaded', () => {
    loadPlaylist();
    setupEventListeners();
});

function setupEventListeners() {
    playBtn.addEventListener('click', togglePlay);
    prevBtn.addEventListener('click', playPrevious);
    nextBtn.addEventListener('click', playNext);
    repeatBtn.addEventListener('click', toggleRepeat);
    progressBarContainer.addEventListener('click', seekTo);
}

async function addSong() {
    const urlInput = document.getElementById('youtubeUrl');
    const youtubeUrl = urlInput.value.trim();
    if (!youtubeUrl) return showNotification('Please enter a YouTube URL!', 'error');

    const addBtn = document.querySelector('.add-btn');
    addBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i>';
    addBtn.disabled = true;

    try {
        const response = await fetch('/.netlify/functions/add-song', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ youtubeUrl })
        });
        const data = await response.json();
        if (response.ok) {
            showNotification('Song added! 🎵', 'success');
            urlInput.value = '';
            await loadPlaylist();
        } else showNotification(data.error, 'error');
    } catch (e) { showNotification('Failed to add', 'error'); }
    finally { addBtn.innerHTML = '<i class="fas fa-plus"></i> Add Song'; addBtn.disabled = false; }
}

async function loadPlaylist() {
    playlistBody.innerHTML = '<div class="loading"><i class="fas fa-spinner fa-spin"></i></div>';
    try {
        const res = await fetch('/.netlify/functions/get-playlist');
        const data = await res.json();
        if (res.ok && data.songs?.length) {
            playlist = data.songs;
            renderPlaylist();
        } else playlistBody.innerHTML = '<div class="empty-state"><i class="fas fa-music"></i><p>No songs yet</p></div>';
    } catch (e) { playlistBody.innerHTML = '<div class="error">Failed to load</div>'; }
}

function renderPlaylist() {
    if (!playlist.length) return loadPlaylist();
    playlistBody.innerHTML = playlist.map((song, i) => `
        <div class="playlist-item ${i === currentSongIndex ? 'playing' : ''}" onclick="playSong(${i})">
            <div class="number">${i + 1}</div>
            <img src="${song.thumbnail_url || 'https://via.placeholder.com/50'}" alt="">
            <div class="track-name">${song.title}</div>
            <div class="artist-name">${song.artist || 'Unknown'}</div>
            <div class="duration">${song.duration || '0:00'}</div>
            <div class="actions">
                <button class="action-btn" onclick="event.stopPropagation(); playSong(${i})"><i class="fas fa-play"></i></button>
                <button class="action-btn delete" onclick="event.stopPropagation(); deleteSong(${song.id})"><i class="fas fa-trash"></i></button>
            </div>
        </div>
    `).join('');
}

function playSong(index) {
    if (index < 0 || index >= playlist.length || !ytPlayer) return;
    currentSongIndex = index;
    const song = playlist[index];
    currentTitle.textContent = song.title;
    currentAlbumArt.src = song.thumbnail_url || 'https://via.placeholder.com/280';
    ytPlayer.loadVideoById(song.youtube_id);
    isPlaying = true;
    updatePlayButton();
    toggleAnimations(true);
    renderPlaylist();
}

function togglePlay() {
    if (!ytPlayer) return;
    if (currentSongIndex === -1 && playlist.length) return playSong(0);
    isPlaying ? ytPlayer.pauseVideo() : ytPlayer.playVideo();
}

function updatePlayButton() {
    playBtn.querySelector('i').className = isPlaying ? 'fas fa-pause' : 'fas fa-play';
}

function playPrevious() { playSong(currentSongIndex > 0 ? currentSongIndex - 1 : playlist.length - 1); }
function playNext() { playSong(currentSongIndex < playlist.length - 1 ? currentSongIndex + 1 : 0); }

// REPEAT LOGIC
function toggleRepeat() {
    if (repeatMode === 'off') {
        repeatMode = 'all';
        repeatBtn.classList.add('active');
        repeatBtn.title = 'Repeat All';
        showNotification('Repeat All On', 'info');
    } else if (repeatMode === 'all') {
        repeatMode = 'one';
        repeatBtn.innerHTML = '<i class="fas fa-repeat"></i> <span style="font-size:10px; position:absolute;">1</span>';
        repeatBtn.style.position = 'relative';
        showNotification('Repeat One On', 'info');
    } else {
        repeatMode = 'off';
        repeatBtn.classList.remove('active');
        repeatBtn.innerHTML = '<i class="fas fa-repeat"></i>';
        showNotification('Repeat Off', 'info');
    }
}

function handleRepeat() {
    if (repeatMode === 'one') {
        ytPlayer.seekTo(0);
        ytPlayer.playVideo();
    } else if (repeatMode === 'all') {
        playNext();
    } else {
        isPlaying = false;
        updatePlayButton();
        toggleAnimations(false);
        if (currentSongIndex < playlist.length - 1) playNext();
    }
}

function startProgressTracking() {
    stopProgressTracking();
    progressInterval = setInterval(updateProgress, 500);
}
function stopProgressTracking() { if (progressInterval) clearInterval(progressInterval); }

function updateProgress() {
    if (!ytPlayer?.getCurrentTime) return;
    const cur = ytPlayer.getCurrentTime(), dur = ytPlayer.getDuration();
    if (dur > 0) {
        progressBar.style.width = `${(cur / dur) * 100}%`;
        currentTimeEl.textContent = formatTime(cur);
        totalTimeEl.textContent = formatTime(dur);
    }
}

function seekTo(e) {
    if (!ytPlayer?.getDuration) return;
    const pct = (e.clientX - progressBarContainer.getBoundingClientRect().left) / progressBarContainer.offsetWidth;
    ytPlayer.seekTo(ytPlayer.getDuration() * pct, true);
}

function formatTime(s) {
    if (isNaN(s)) return '0:00';
    return `${Math.floor(s / 60)}:${Math.floor(s % 60).toString().padStart(2, '0')}`;
}

async function deleteSong(id) {
    if (!confirm('Delete this song?')) return;
    try {
        const res = await fetch('/.netlify/functions/delete-song', {
            method: 'DELETE', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id })
        });
        if (res.ok) { showNotification('Deleted', 'success'); loadPlaylist(); }
    } catch (e) { showNotification('Failed', 'error'); }
}

function showNotification(msg, type = 'info') {
    const n = document.createElement('div');
    n.className = 'notification';
    n.textContent = msg;
    n.style.borderColor = type === 'success' ? 'var(--neon-green)' : type === 'error' ? '#ff4444' : 'var(--neon-cyan)';
    document.body.appendChild(n);
    setTimeout(() => { n.style.opacity = '0'; setTimeout(() => n.remove(), 300); }, 2500);
}
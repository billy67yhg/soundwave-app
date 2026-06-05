// Configuration
const SUPABASE_URL = 'YOUR_SUPABASE_URL';
const SUPABASE_KEY = 'YOUR_SUPABASE_KEY';

// State
let playlist = [];
let currentSongIndex = -1;
let ytPlayer = null;
let isPlaying = false;
let progressInterval = null;

// DOM Elements
const playBtn = document.getElementById('playBtn');
const prevBtn = document.getElementById('prevBtn');
const nextBtn = document.getElementById('nextBtn');
const progressBar = document.getElementById('progressBar');
const progressBarContainer = document.getElementById('progressBarContainer');
const currentTimeEl = document.getElementById('currentTime');
const totalTimeEl = document.getElementById('totalTime');
const currentTitle = document.getElementById('currentTitle');
const currentAlbumArt = document.getElementById('currentAlbumArt');
const playlistBody = document.getElementById('playlistBody');

// Initialize YouTube Player when API is ready
window.onYouTubeIframeAPIReady = function () {
    ytPlayer = new YT.Player('youtube-player', {
        height: '0',
        width: '0',
        playerVars: {
            autoplay: 0,
            controls: 0,
            disablekb: 1,
            fs: 0,
            modestbranding: 1,
            rel: 0
        },
        events: {
            'onReady': onPlayerReady,
            'onStateChange': onPlayerStateChange
        }
    });
};

function onPlayerReady(event) {
    console.log('YouTube Player Ready');
}

function onPlayerStateChange(event) {
    if (event.data === YT.PlayerState.PLAYING) {
        isPlaying = true;
        updatePlayButton();
        startProgressTracking();
    } else if (event.data === YT.PlayerState.PAUSED) {
        isPlaying = false;
        updatePlayButton();
        stopProgressTracking();
    } else if (event.data === YT.PlayerState.ENDED) {
        playNext();
    }
}

// Setup Event Listeners
document.addEventListener('DOMContentLoaded', () => {
    loadPlaylist();
    setupEventListeners();
});

function setupEventListeners() {
    playBtn.addEventListener('click', togglePlay);
    prevBtn.addEventListener('click', playPrevious);
    nextBtn.addEventListener('click', playNext);

    progressBarContainer.addEventListener('click', seekTo);
}

// Add Song Function
async function addSong() {
    const urlInput = document.getElementById('youtubeUrl');
    const youtubeUrl = urlInput.value.trim();

    if (!youtubeUrl) {
        showNotification('Please enter a YouTube URL!', 'error');
        return;
    }

    const addBtn = document.querySelector('.add-btn');
    addBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Adding...';
    addBtn.disabled = true;

    try {
        const response = await fetch('/.netlify/functions/add-song', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ youtubeUrl })
        });

        const data = await response.json();

        if (response.ok) {
            showNotification('Song added successfully! 🎵', 'success');
            urlInput.value = '';
            await loadPlaylist();
        } else {
            showNotification('Error: ' + data.error, 'error');
        }
    } catch (error) {
        console.error('Error:', error);
        showNotification('Failed to add song', 'error');
    } finally {
        addBtn.innerHTML = '<i class="fas fa-plus"></i> Add Song';
        addBtn.disabled = false;
    }
}

// Load Playlist
async function loadPlaylist() {
    playlistBody.innerHTML = '<div class="loading"><i class="fas fa-spinner fa-spin"></i></div>';

    try {
        const response = await fetch('/.netlify/functions/get-playlist');
        const data = await response.json();

        if (response.ok && data.songs && data.songs.length > 0) {
            playlist = data.songs;
            renderPlaylist();
        } else {
            showEmptyState();
        }
    } catch (error) {
        console.error('Error:', error);
        playlistBody.innerHTML = '<div class="error">Failed to load playlist</div>';
    }
}

// Render Playlist
function renderPlaylist() {
    if (playlist.length === 0) {
        showEmptyState();
        return;
    }

    playlistBody.innerHTML = playlist.map((song, index) => `
        <div class="playlist-item ${index === currentSongIndex ? 'playing' : ''}" onclick="playSong(${index})">
            <div class="number">${index + 1}</div>
            <img src="${song.thumbnail_url || 'https://via.placeholder.com/50'}" alt="${song.title}" class="thumbnail">
            <div class="track-name">${song.title}</div>
            <div class="artist-name">${song.artist || 'Unknown Artist'}</div>
            <div class="album-name">${song.youtube_id}</div>
            <div class="duration">${song.duration || '0:00'}</div>
            <div class="actions">
                <button class="action-btn" onclick="event.stopPropagation(); playSong(${index})">
                    <i class="fas fa-play"></i>
                </button>
                <button class="action-btn delete" onclick="event.stopPropagation(); deleteSong(${song.id})">
                    <i class="fas fa-trash"></i>
                </button>
            </div>
        </div>
    `).join('');
}

function showEmptyState() {
    playlistBody.innerHTML = `
        <div class="empty-state">
            <i class="fas fa-music"></i>
            <p>No songs yet. Add your first song!</p>
        </div>
    `;
}

// Play Song
function playSong(index) {
    if (index < 0 || index >= playlist.length || !ytPlayer) return;

    currentSongIndex = index;
    const song = playlist[index];

    currentTitle.textContent = song.title;
    currentAlbumArt.src = song.thumbnail_url || 'https://via.placeholder.com/280';

    // Load & play video
    ytPlayer.loadVideoById(song.youtube_id);
    isPlaying = true;
    updatePlayButton();
    renderPlaylist();

    showNotification(`Now playing: ${song.title}`, 'info');
}

// Toggle Play/Pause
function togglePlay() {
    if (!ytPlayer) return;

    if (currentSongIndex === -1 && playlist.length > 0) {
        playSong(0);
        return;
    }

    if (isPlaying) {
        ytPlayer.pauseVideo();
    } else {
        ytPlayer.playVideo();
    }
}

function updatePlayButton() {
    const icon = playBtn.querySelector('i');
    icon.className = isPlaying ? 'fas fa-pause' : 'fas fa-play';
}

// Play Previous
function playPrevious() {
    if (currentSongIndex > 0) {
        playSong(currentSongIndex - 1);
    } else if (playlist.length > 0) {
        playSong(playlist.length - 1);
    }
}

// Play Next
function playNext() {
    if (currentSongIndex < playlist.length - 1) {
        playSong(currentSongIndex + 1);
    } else if (playlist.length > 0) {
        playSong(0);
    }
}

// Progress Tracking
function startProgressTracking() {
    stopProgressTracking();
    progressInterval = setInterval(updateProgress, 500);
}

function stopProgressTracking() {
    if (progressInterval) {
        clearInterval(progressInterval);
        progressInterval = null;
    }
}

function updateProgress() {
    if (!ytPlayer || !ytPlayer.getCurrentTime) return;

    const currentTime = ytPlayer.getCurrentTime();
    const duration = ytPlayer.getDuration();

    if (duration > 0) {
        const progress = (currentTime / duration) * 100;
        progressBar.style.width = progress + '%';
        currentTimeEl.textContent = formatTime(currentTime);
        totalTimeEl.textContent = formatTime(duration);
    }
}

function seekTo(event) {
    if (!ytPlayer || !ytPlayer.getDuration) return;

    const rect = progressBarContainer.getBoundingClientRect();
    const clickX = event.clientX - rect.left;
    const width = rect.width;
    const percentage = clickX / width;

    const duration = ytPlayer.getDuration();
    ytPlayer.seekTo(duration * percentage, true);
}

function formatTime(seconds) {
    if (isNaN(seconds)) return '0:00';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
}

// Delete Song
async function deleteSong(id) {
    if (!confirm('Are you sure you want to delete this song?')) return;

    try {
        const response = await fetch('/.netlify/functions/delete-song', {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id })
        });

        if (response.ok) {
            showNotification('Song deleted successfully!', 'success');
            await loadPlaylist();
        } else {
            showNotification('Failed to delete song', 'error');
        }
    } catch (error) {
        console.error('Error:', error);
        showNotification('Failed to delete song', 'error');
    }
}

// Notification System
function showNotification(message, type = 'info') {
    const existing = document.querySelector('.notification');
    if (existing) existing.remove();

    const notification = document.createElement('div');
    notification.className = `notification ${type}`;
    notification.textContent = message;
    notification.style.cssText = `
        position: fixed; top: 20px; right: 20px; padding: 16px 24px;
        background: ${type === 'success' ? '#1DB954' : type === 'error' ? '#ff4444' : '#2a2f3e'};
        color: white; border-radius: 8px; box-shadow: 0 4px 12px rgba(0,0,0,0.3);
        z-index: 1000; animation: slideIn 0.3s ease;
    `;

    document.body.appendChild(notification);
    setTimeout(() => {
        notification.style.animation = 'slideOut 0.3s ease';
        setTimeout(() => notification.remove(), 300);
    }, 3000);
}

// Add CSS animations
const style = document.createElement('style');
style.textContent = `
    @keyframes slideIn { from { transform: translateX(400px); opacity: 0; } to { transform: translateX(0); opacity: 1; } }
    @keyframes slideOut { from { transform: translateX(0); opacity: 1; } to { transform: translateX(400px); opacity: 0; } }
`;
document.head.appendChild(style);
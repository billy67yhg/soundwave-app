const SUPABASE_URL = 'YOUR_SUPABASE_URL';
const SUPABASE_KEY = 'YOUR_SUPABASE_KEY';

let playlist = [];
let allPlaylists = [];
let currentSongIndex = -1;
let currentPlaylistId = null;
let ytPlayer = null;
let isPlaying = false;
let repeatMode = 'off';
let progressInterval = null;
let currentTrackId = null;

// DOM Elements
const playBtn = document.getElementById('playBtn');
const playBtnLarge = document.getElementById('playBtnLarge');
const prevBtn = document.getElementById('prevBtn');
const nextBtn = document.getElementById('nextBtn');
const repeatBtn = document.getElementById('repeatBtn');
const progressBar = document.getElementById('progressBar');
const progressBarContainer = document.getElementById('progressBarContainer');
const currentTimeEl = document.getElementById('currentTime');
const totalTimeEl = document.getElementById('totalTime');
const currentTitle = document.getElementById('currentTitle');
const currentArtist = document.getElementById('currentArtist');
const currentAlbumArt = document.getElementById('currentAlbumArt');
const playlistBody = document.getElementById('playlistBody');
const trackMenu = document.getElementById('trackMenu');
const volumeSlider = document.querySelector('.volume-slider');
const volumeBar = document.querySelector('.volume-bar');

// YouTube Player Init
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
    console.log('Player Ready');
    // Set initial volume
    ytPlayer.setVolume(70);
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
        handleRepeat();
    }
}

document.addEventListener('DOMContentLoaded', () => {
    loadUserPlaylists();
    setupEventListeners();
    setupVolumeControl();
    setupGlobalClick();
});

function setupEventListeners() {
    playBtn?.addEventListener('click', togglePlay);
    playBtnLarge?.addEventListener('click', togglePlay);
    prevBtn?.addEventListener('click', playPrevious);
    nextBtn?.addEventListener('click', playNext);
    repeatBtn?.addEventListener('click', toggleRepeat);
    progressBarContainer?.addEventListener('click', seekTo);
}

function setupVolumeControl() {
    if (volumeSlider) {
        volumeSlider.addEventListener('click', (e) => {
            if (!ytPlayer) return;

            const rect = volumeSlider.getBoundingClientRect();
            const clickX = e.clientX - rect.left;
            const percentage = Math.max(0, Math.min(1, clickX / rect.width));
            const volume = Math.round(percentage * 100);

            ytPlayer.setVolume(volume);
            volumeBar.style.width = `${percentage * 100}%`;

            // Save to localStorage
            localStorage.setItem('soundwave_volume', volume);
        });

        // Load saved volume
        const savedVolume = localStorage.getItem('soundwave_volume') || 70;
        volumeBar.style.width = `${savedVolume}%`;
        if (ytPlayer) ytPlayer.setVolume(savedVolume);
    }
}

function setupGlobalClick() {
    document.addEventListener('click', (e) => {
        if (!e.target.closest('.action-btn') && !e.target.closest('.playlist-item')) {
            trackMenu.classList.remove('show');
        }
    });
}

// ========== PLAYLIST MANAGEMENT ==========

async function loadUserPlaylists() {
    try {
        const response = await fetch('/.netlify/functions/get-playlists');
        const data = await response.json();

        if (response.ok && data.playlists) {
            allPlaylists = data.playlists;
            renderPlaylistSidebar();

            // Load first playlist by default
            if (allPlaylists.length > 0) {
                currentPlaylistId = allPlaylists[0].id;
                loadPlaylist(currentPlaylistId);
            }
        }
    } catch (error) {
        console.error('Error loading playlists:', error);
    }
}

function renderPlaylistSidebar() {
    const librarySection = document.querySelector('.nav-section-title');
    if (!librarySection) return;

    const navSection = librarySection.parentElement;

    // ✅ PERBAIKAN 1: Hapus playlist lama dengan selector yang tepat
    // Kita target elemen yang memiliki KEDUA class: 'nav-item' DAN 'playlist-link'
    const existingPlaylistItems = navSection.querySelectorAll('.nav-item.playlist-link');
    existingPlaylistItems.forEach(item => item.remove());

    // ✅ Render playlist dari database
    allPlaylists.forEach(pl => {
        const link = document.createElement('a');
        link.href = '#';
        link.className = `nav-item playlist-link ${pl.id === currentPlaylistId ? 'active' : ''}`;
        link.innerHTML = `
            <i class="fas fa-list-ul"></i>
            <span>${pl.name}</span>
        `;
        link.onclick = (e) => {
            e.preventDefault();

            // ✅ PERBAIKAN 2: Update UI 'active' tanpa re-render semua sidebar
            navSection.querySelectorAll('.playlist-link').forEach(l => l.classList.remove('active'));
            link.classList.add('active');

            currentPlaylistId = pl.id;
            loadPlaylist(pl.id);
        };
        navSection.appendChild(link);
    });

    // ✅ PERBAIKAN 3: Pastikan tombol "Create Playlist" hanya dibuat sekali
    // Kita cek apakah tombol ini sudah ada sebelum membuatnya
    if (!navSection.querySelector('.create-playlist-btn')) {
        const createBtn = document.createElement('a');
        createBtn.href = '#';
        createBtn.className = 'nav-item playlist-link create-playlist-btn'; // Tambah class unik
        createBtn.innerHTML = `
            <i class="fas fa-plus-circle" style="color: var(--accent-primary);"></i>
            <span style="color: var(--accent-primary);">Create Playlist</span>
        `;
        createBtn.onclick = (e) => {
            e.preventDefault();
            createNewPlaylist();
        };
        navSection.appendChild(createBtn);
    }
}

async function createNewPlaylist() {
    const name = prompt('Enter playlist name:');
    if (!name || !name.trim()) return;

    const description = prompt('Description (optional):') || '';

    try {
        const response = await fetch('/.netlify/functions/create-playlist', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                name: name.trim(),
                description: description.trim()
            })
        });

        const data = await response.json();

        if (response.ok) {
            showNotification(`Playlist "${name}" created!`, 'success');
            await loadUserPlaylists();
        } else {
            showNotification(data.error, 'error');
        }
    } catch (error) {
        console.error('Error:', error);
        showNotification('Failed to create playlist', 'error');
    }
}

async function loadPlaylist(playlistId) {
    if (!playlistId) return;

    playlistBody.innerHTML = '<div class="loading"><i class="fas fa-spinner fa-spin"></i></div>';

    try {
        const response = await fetch(`/.netlify/functions/get-playlist-songs?playlist_id=${playlistId}`);
        const data = await response.json();

        if (response.ok && data.songs && data.songs.length > 0) {
            playlist = data.songs;
            renderPlaylist();
        } else {
            playlistBody.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-music"></i>
                    <p>No songs in this playlist yet.</p>
                    <p style="font-size: 13px; margin-top: 10px;">Paste YouTube link above to add songs!</p>
                </div>
            `;
        }
    } catch (error) {
        console.error('Error:', error);
        playlistBody.innerHTML = '<div class="error">Failed to load playlist</div>';
    }
}

async function addSong() {
    const urlInput = document.getElementById('youtubeUrl');
    const youtubeUrl = urlInput.value.trim();

    if (!youtubeUrl) {
        showNotification('Please enter a YouTube URL!', 'error');
        return;
    }

    if (!currentPlaylistId) {
        showNotification('Please select or create a playlist first!', 'error');
        return;
    }

    const addBtn = document.querySelector('.add-btn');
    const originalText = addBtn.innerHTML;
    addBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Adding...';
    addBtn.disabled = true;

    try {
        const response = await fetch('/.netlify/functions/add-song', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                youtubeUrl,
                playlist_id: currentPlaylistId
            })
        });

        const data = await response.json();

        if (response.ok) {
            showNotification('Song added successfully! 🎵', 'success');
            urlInput.value = '';
            await loadPlaylist(currentPlaylistId);
        } else {
            showNotification(data.error, 'error');
        }
    } catch (error) {
        console.error('Error:', error);
        showNotification('Failed to add song', 'error');
    } finally {
        addBtn.innerHTML = originalText;
        addBtn.disabled = false;
    }
}

function renderPlaylist() {
    if (!playlist.length) return loadPlaylist(currentPlaylistId);

    playlistBody.innerHTML = playlist.map((song, index) => `
        <div class="playlist-item ${index === currentSongIndex ? 'playing' : ''}" onclick="playSong(${index})">
            <div class="number">${index + 1}</div>
            <img src="${song.thumbnail_url || 'https://via.placeholder.com/50'}" alt="${song.title}">
            <div class="track-name">${song.title}</div>
            <div class="artist-name">${song.artist || 'Unknown Artist'}</div>
            <div class="album-name">${song.youtube_id}</div>
            <div class="duration">${song.duration || '0:00'}</div>
            <div class="actions">
                <button class="action-btn" onclick="event.stopPropagation(); playSong(${index})" title="Play">
                    <i class="fas fa-play"></i>
                </button>
                <button class="action-btn" onclick="event.stopPropagation(); showTrackMenu(event, ${index})" title="More">
                    <i class="fas fa-ellipsis-h"></i>
                </button>
            </div>
        </div>
    `).join('');
}

function showTrackMenu(event, index) {
    event.stopPropagation();
    currentTrackId = index;

    const rect = event.target.getBoundingClientRect();
    trackMenu.style.top = `${rect.bottom + 5}px`;
    trackMenu.style.left = `${rect.left - 150}px`;
    trackMenu.classList.add('show');
}

function playSong(index) {
    if (index < 0 || index >= playlist.length || !ytPlayer) return;

    currentSongIndex = index;
    const song = playlist[index];

    currentTitle.textContent = song.title;
    currentArtist.textContent = song.artist || 'Unknown Artist';
    currentAlbumArt.src = song.thumbnail_url || 'https://via.placeholder.com/400';

    ytPlayer.loadVideoById(song.youtube_id);
    isPlaying = true;
    updatePlayButton();
    renderPlaylist();

    showNotification(`Now playing: ${song.title}`, 'info');
}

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
    const icons = [playBtn, playBtnLarge].filter(Boolean);
    icons.forEach(btn => {
        if (btn) {
            const icon = btn.querySelector('i');
            icon.className = isPlaying ? 'fas fa-pause' : 'fas fa-play';
        }
    });
}

function playPrevious() {
    if (currentSongIndex > 0) {
        playSong(currentSongIndex - 1);
    } else if (playlist.length > 0) {
        playSong(playlist.length - 1);
    }
}

function playNext() {
    if (currentSongIndex < playlist.length - 1) {
        playSong(currentSongIndex + 1);
    } else if (playlist.length > 0) {
        playSong(0);
    }
}

function toggleRepeat() {
    if (repeatMode === 'off') {
        repeatMode = 'all';
        repeatBtn.classList.add('active');
        showNotification('Repeat All On', 'info');
    } else if (repeatMode === 'all') {
        repeatMode = 'one';
        repeatBtn.innerHTML = '<i class="fas fa-repeat"></i><span style="font-size:10px;position:absolute;bottom:5px;right:5px;">1</span>';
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
        if (currentSongIndex < playlist.length - 1) playNext();
    }
}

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

// Track Menu Actions
function addToQueue() {
    showNotification('Added to queue', 'success');
    trackMenu.classList.remove('show');
}

function seeAlbum() {
    showNotification('Opening album view...', 'info');
    trackMenu.classList.remove('show');
}

function goToArtist() {
    showNotification('Navigating to artist page...', 'info');
    trackMenu.classList.remove('show');
}

function shareTrack() {
    if (currentTrackId !== null && navigator.share) {
        const song = playlist[currentTrackId];
        navigator.share({
            title: song.title,
            text: `Check out "${song.title}" by ${song.artist}`,
            url: window.location.href
        });
    } else {
        showNotification('Link copied to clipboard!', 'success');
    }
    trackMenu.classList.remove('show');
}

function addToPlaylist() {
    showNotification('Add to playlist dialog', 'info');
    trackMenu.classList.remove('show');
}

function deleteFromMenu() {
    if (currentTrackId !== null && confirm('Remove this song from playlist?')) {
        deleteSong(playlist[currentTrackId].id);
    }
    trackMenu.classList.remove('show');
}

async function deleteSong(id) {
    try {
        const response = await fetch('/.netlify/functions/delete-song', {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id })
        });

        if (response.ok) {
            showNotification('Song removed from playlist', 'success');
            await loadPlaylist(currentPlaylistId);
        } else {
            showNotification('Failed to delete song', 'error');
        }
    } catch (error) {
        console.error('Error:', error);
        showNotification('Failed to delete song', 'error');
    }
}

function showNotification(message, type = 'info') {
    const existing = document.querySelector('.notification');
    if (existing) existing.remove();

    const notification = document.createElement('div');
    notification.className = 'notification';
    notification.textContent = message;
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        padding: 16px 24px;
        background: ${type === 'success' ? 'var(--accent-primary)' : type === 'error' ? '#ff4444' : 'var(--bg-tertiary)'};
        color: ${type === 'success' ? '#000' : 'white'};
        border-radius: 12px;
        box-shadow: 0 8px 32px rgba(0,0,0,0.4);
        z-index: 10000;
        animation: slideIn 0.3s ease;
        font-weight: 600;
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
    @keyframes slideIn {
        from { transform: translateX(400px); opacity: 0; }
        to { transform: translateX(0); opacity: 1; }
    }
    @keyframes slideOut {
        from { transform: translateX(0); opacity: 1; }
        to { transform: translateX(400px); opacity: 0; }
    }
`;
document.head.appendChild(style);
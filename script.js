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
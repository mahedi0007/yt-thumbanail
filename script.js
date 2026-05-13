// DOM Elements
const videoUrlInput = document.getElementById('videoUrl');
const fetchBtn = document.getElementById('fetchBtn');
const videosGrid = document.getElementById('videosGrid');
const emptyState = document.getElementById('emptyState');
const errorMessage = document.getElementById('errorMessage');
const toast = document.getElementById('toast');

// Global state
let videos = [];

// Event Listeners
fetchBtn.addEventListener('click', handleAddVideo);
videoUrlInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') handleAddVideo();
});

// Handle adding video
async function handleAddVideo() {
    const url = videoUrlInput.value.trim();

    // Clear previous errors
    clearError();

    // Validate input
    if (!url) {
        showError('Please enter a YouTube URL or Video ID');
        return;
    }

    // Add loading state
    fetchBtn.disabled = true;
    fetchBtn.textContent = '⏳ Loading...';

    try {
        // Extract video ID
        const videoId = extractVideoId(url);

        if (!videoId) {
            showError('Invalid YouTube URL or Video ID. Please check and try again.');
            return;
        }

        // Check if video already added
        if (videos.some(v => v.id === videoId)) {
            showError('This video is already in your list!');
            return;
        }

        // Fetch video metadata
        fetchBtn.textContent = '📥 Loading metadata...';
        const metadata = await fetchVideoMetadata(videoId);

        // Fetch video stats
        fetchBtn.textContent = '📊 Loading stats...';
        const stats = await fetchVideoStats(videoId);

        // Create video object
        const videoObj = {
            id: videoId,
            title: metadata.title,
            channel: metadata.author,
            views: stats.viewCount,
            date: stats.uploadDate,
            description: 'Video content available on YouTube...',
            thumbnail: `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`
        };

        // Add to videos array
        videos.push(videoObj);

        // Render grid
        renderVideosGrid();

        // Clear input
        videoUrlInput.value = '';
        videoUrlInput.focus();

        showSuccess('Video added successfully!');

    } catch (error) {
        showError('Failed to load video data. Please check the URL and try again.');
        console.error('Error:', error);
    } finally {
        fetchBtn.disabled = false;
        fetchBtn.textContent = 'Add Video';
    }
}

// Render videos grid
function renderVideosGrid() {
    // Show/hide empty state
    if (videos.length === 0) {
        emptyState.style.display = 'flex';
        videosGrid.innerHTML = '';
        return;
    }

    emptyState.style.display = 'none';

    // Create grid HTML
    videosGrid.innerHTML = videos.map((video, index) => `
        <div class="video-card" data-index="${index}">
            <!-- Thumbnail -->
            <div class="video-thumbnail-container">
                <img src="${video.thumbnail}" alt="${video.title}" class="thumbnail-preview" onerror="this.src='https://via.placeholder.com/300x170?text=Thumbnail'">
                <div class="video-duration">--:--</div>
            </div>

            <!-- Video Info -->
            <div class="video-info">
                <h3 class="video-title" title="${video.title}">${video.title}</h3>
                <div class="video-channel">
                    <span class="channel-name">${video.channel}</span>
                </div>
                <div class="video-stats">
                    <span class="stat">👁️ ${video.views}</span>
                    <span class="stat-separator">•</span>
                    <span class="stat">📅 ${video.date}</span>
                </div>
            </div>

            <!-- Actions -->
            <div class="video-actions">
                <button class="btn btn-download btn-download-max" data-id="${video.id}" title="Download Max Quality">📥 Download</button>
                <button class="btn btn-secondary btn-remove" data-index="${index}" title="Remove from list">❌</button>
            </div>
        </div>
    `).join('');

    // Add event listeners to new buttons
    document.querySelectorAll('.btn-download-max').forEach(btn => {
        btn.addEventListener('click', (e) => {
            downloadThumbnail(e.currentTarget.dataset.id, 'maxresdefault', '1280x720');
        });
    });

    document.querySelectorAll('.btn-remove').forEach(btn => {
        btn.addEventListener('click', (e) => {
            removeVideo(parseInt(e.currentTarget.dataset.index));
        });
    });
}

// Fetch YouTube Video Metadata using oEmbed
async function fetchVideoMetadata(videoId) {
    try {
        const response = await fetch(
            `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${videoId}&format=json`
        );
        
        if (!response.ok) throw new Error('Failed to fetch metadata');
        
        const data = await response.json();
        
        return {
            title: data.title || 'Unknown Title',
            author: data.author_name || 'Unknown Channel',
            thumbnailUrl: data.thumbnail_url || '',
            html: data.html || ''
        };
    } catch (error) {
        console.error("Error fetching metadata:", error);
        return {
            title: 'Unknown Title',
            author: 'Unknown Channel',
            thumbnailUrl: '',
            html: ''
        };
    }
}

// Get view count and upload date using YouTube Data API alternative
async function fetchVideoStats(videoId) {
    try {
        // Try to get data from YouTube's internal API
        const response = await fetch(
            `https://www.youtube.com/watch?v=${videoId}&hl=en`,
            { headers: { 'User-Agent': 'Mozilla/5.0' } }
        );
        
        const html = await response.text();
        
        // Try to extract upload date and view count from page HTML
        let uploadDate = 'Unknown Date';
        let viewCount = '0 views';
        
        // Search for date pattern (basic extraction)
        const dateMatch = html.match(/"uploadDate":"([^"]+)"/);
        if (dateMatch && dateMatch[1]) {
            const date = new Date(dateMatch[1]);
            uploadDate = date.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
        }
        
        // Search for view count pattern
        const viewMatch = html.match(/"viewCount":"(\d+)"/);
        if (viewMatch && viewMatch[1]) {
            viewCount = formatViewCount(parseInt(viewMatch[1]));
        }
        
        return { uploadDate, viewCount };
    } catch (error) {
        console.error("Error fetching video stats:", error);
        return { uploadDate: 'Unknown Date', viewCount: '0 views' };
    }
}

// Format view count to readable format
function formatViewCount(count) {
    if (count >= 1000000) {
        return (count / 1000000).toFixed(1) + 'M views';
    } else if (count >= 1000) {
        return (count / 1000).toFixed(1) + 'K views';
    } else {
        return count + ' views';
    }
}
// Extract video ID from YouTube URL
function extractVideoId(url) {
    const patterns = [
        // Standard YouTube URL
        /(?:youtube\.com\/watch\?v=|youtu\.be\/)([a-zA-Z0-9_-]{11})/,
        // YouTube with additional parameters
        /youtube\.com\/watch\?.*v=([a-zA-Z0-9_-]{11})/,
        // Short URL
        /youtu\.be\/([a-zA-Z0-9_-]{11})/,
        // Video ID only
        /^([a-zA-Z0-9_-]{11})$/

    ];

    for (let pattern of patterns) {
        const match = url.match(pattern);
        if (match && match[1]) {
            return match[1];
        }
    }

    return null;
}

// Validate URL
function isValidUrl(url) {
    try {
        new URL(url);
        return true;
    } catch (e) {
        return false;
    }
}

// Remove video from grid
function removeVideo(index) {
    videos.splice(index, 1);
    renderVideosGrid();
    showSuccess('Video removed from list');
}

// Download thumbnail
function downloadThumbnail(videoId, quality, size) {
    const imageUrl = `https://img.youtube.com/vi/${videoId}/${quality}.jpg`;
    const link = document.createElement('a');
    link.href = imageUrl;
    link.download = `youtube-thumbnail-${videoId}-${size}.jpg`;
    link.style.display = 'none';

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    showSuccess(`Downloaded: ${size}`);
}

// Show error
function showError(message) {
    errorMessage.textContent = message;
    errorMessage.classList.add('show');
}

// Clear error
function clearError() {
    errorMessage.textContent = '';
    errorMessage.classList.remove('show');
}

// Show success toast
function showSuccess(message) {
    showToast(message, 'success');
}

// Show toast notification
function showToast(message, type = 'default') {
    toast.textContent = message;
    toast.className = `toast show ${type}`;

    // Auto hide after 3 seconds
    setTimeout(() => {
        toast.classList.remove('show');
    }, 3000);
}

// Keyboard shortcuts
document.addEventListener('keydown', (e) => {
    // Ctrl/Cmd + Enter to fetch
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        if (document.activeElement === videoUrlInput) {
            handleFetchThumbnail();
        }
    }

    // Escape to reset
    if (e.key === 'Escape') {
        if (previewWrapper.style.display !== 'none') {
            handleReset();
        }
    }
});

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    videoUrlInput.focus();
    renderVideosGrid();
});

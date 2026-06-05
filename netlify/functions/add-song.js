const { createClient } = require('@supabase/supabase-js');

exports.handler = async (event) => {
    if (event.httpMethod !== 'POST') {
        return { statusCode: 405, body: 'Method Not Allowed' };
    }

    try {
        const { youtubeUrl } = JSON.parse(event.body);

        // Extract YouTube video ID
        const videoId = extractVideoId(youtubeUrl);
        if (!videoId) {
            return {
                statusCode: 400,
                body: JSON.stringify({ error: 'Invalid YouTube URL' })
            };
        }

        // Fetch data from YouTube API
        const youtubeData = await fetchYouTubeData(videoId);

        // Setup Supabase client
        const supabase = createClient(
            process.env.SUPABASE_URL,
            process.env.SUPABASE_KEY
        );

        // Check if song already exists
        const { data: existing } = await supabase
            .from('playlists')
            .select('id')
            .eq('youtube_id', videoId)
            .single();

        if (existing) {
            return {
                statusCode: 409,
                body: JSON.stringify({ error: 'Song already exists in playlist' })
            };
        }

        // Insert to database
        const { data, error } = await supabase
            .from('playlists')
            .insert([{
                youtube_id: videoId,
                title: youtubeData.title,
                artist: youtubeData.channelTitle,
                thumbnail_url: youtubeData.thumbnail,
                duration: formatDuration(youtubeData.duration),
                youtube_url: youtubeUrl
            }])
            .select();

        if (error) throw error;

        return {
            statusCode: 201,
            body: JSON.stringify({ success: true, data: data[0] })
        };

    } catch (error) {
        console.error('Error:', error);
        return {
            statusCode: 500,
            body: JSON.stringify({ error: error.message })
        };
    }
};

function extractVideoId(url) {
    const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|\&v=)([^#\&\?]*).*/;
    const match = url.match(regExp);
    return (match && match[2].length === 11) ? match[2] : null;
}

async function fetchYouTubeData(videoId) {
    const apiKey = process.env.YOUTUBE_API_KEY;
    const response = await fetch(
        `https://www.googleapis.com/youtube/v3/videos?part=snippet,contentDetails&id=${videoId}&key=${apiKey}`
    );

    const data = await response.json();

    if (!data.items || data.items.length === 0) {
        throw new Error('Video not found');
    }

    const video = data.items[0];
    return {
        title: video.snippet.title,
        channelTitle: video.snippet.channelTitle,
        thumbnail: video.snippet.thumbnails.medium?.url || video.snippet.thumbnails.default.url,
        duration: video.contentDetails.duration
    };
}

function formatDuration(duration) {
    const match = duration.match(/PT(\d+H)?(\d+M)?(\d+S)?/);
    const hours = (match[1] || '').replace('H', '');
    const minutes = (match[2] || '').replace('M', '');
    const seconds = (match[3] || '').replace('S', '');

    if (hours) {
        return `${hours}:${minutes.padStart(2, '0')}:${seconds.padStart(2, '0')}`;
    }
    return `${minutes || '0'}:${seconds.padStart(2, '0')}`;
}
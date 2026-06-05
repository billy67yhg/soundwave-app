const { createClient } = require('@supabase/supabase-js');

exports.handler = async (event) => {
    try {
        const { playlist_id } = event.queryStringParameters;

        if (!playlist_id) {
            return {
                statusCode: 400,
                body: JSON.stringify({ error: 'Playlist ID required' })
            };
        }

        const supabase = createClient(
            process.env.SUPABASE_URL,
            process.env.SUPABASE_KEY
        );

        const { data, error } = await supabase
            .from('playlists')
            .select('*')
            .eq('playlist_id', parseInt(playlist_id))
            .order('created_at', { ascending: false });

        if (error) throw error;

        return {
            statusCode: 200,
            body: JSON.stringify({ songs: data || [] })
        };

    } catch (error) {
        console.error('Error:', error);
        return {
            statusCode: 500,
            body: JSON.stringify({ error: error.message })
        };
    }
};
const { createClient } = require('@supabase/supabase-js');

exports.handler = async (event) => {
    if (event.httpMethod !== 'POST') {
        return { statusCode: 405, body: 'Method Not Allowed' };
    }

    try {
        const { name, description } = JSON.parse(event.body);

        if (!name) {
            return {
                statusCode: 400,
                body: JSON.stringify({ error: 'Playlist name is required' })
            };
        }

        const supabase = createClient(
            process.env.SUPABASE_URL,
            process.env.SUPABASE_KEY
        );

        const { data, error } = await supabase
            .from('user_playlists')
            .insert([{
                name: name.trim(),
                description: description?.trim() || ''
            }])
            .select();

        if (error) throw error;

        return {
            statusCode: 201,
            body: JSON.stringify({ success: true, playlist: data[0] })
        };

    } catch (error) {
        console.error('Error:', error);
        return {
            statusCode: 500,
            body: JSON.stringify({ error: error.message })
        };
    }
};
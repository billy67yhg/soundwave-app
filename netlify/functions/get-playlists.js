const { createClient } = require('@supabase/supabase-js');

exports.handler = async () => {
    try {
        const supabase = createClient(
            process.env.SUPABASE_URL,
            process.env.SUPABASE_KEY
        );

        const { data, error } = await supabase
            .from('user_playlists')
            .select('*')
            .order('created_at', { ascending: true });

        if (error) throw error;

        return {
            statusCode: 200,
            body: JSON.stringify({ playlists: data || [] })
        };

    } catch (error) {
        console.error('Error:', error);
        return {
            statusCode: 500,
            body: JSON.stringify({ error: error.message })
        };
    }
};
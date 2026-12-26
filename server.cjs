
const express = require('express');
const cors = require('cors');
const path = require('path');
const { pathToFileURL } = require('url');
require('dotenv').config({ path: 'openai.env' });

const app = express();

app.use(cors());
app.use(express.json({ limit: '2mb' })); // web wizard edits post the full generated page

// Dynamically load and cache ESM handlers
const handlers = {};

async function getHandler(moduleName) {
    if (!handlers[moduleName]) {
        handlers[moduleName] = (await import(pathToFileURL(path.resolve(`./api/${moduleName}.js`)).href)).default;
    }
    return handlers[moduleName];
}

// Voronoi used to be misspelled; keep old links working.
app.get(['/vornoi', '/vornoi.html'], (req, res) => res.redirect(301, '/voronoi.html'));

// Route for /api/random-words (with and without .js extension)
app.all('/api/random-words', async (req, res) => {
  try {
    const handler = await getHandler('random-words');
    handler(req, res);
  } catch (error) {
    console.error('Error loading random-words handler:', error);
    res.status(500).json({ error: 'Failed to load handler', details: error.message });
  }
});

app.all('/api/random-words.js', async (req, res) => {
  try {
    const handler = await getHandler('random-words');
    handler(req, res);
  } catch (error) {
    console.error('Error loading random-words handler:', error);
    res.status(500).json({ error: 'Failed to load handler', details: error.message });
  }
});

// Route for /api/generate (with and without .js extension)
app.all('/api/generate', async (req, res) => {
  try {
    const handler = await getHandler('generate');
    handler(req, res);
  } catch (error) {
    console.error('Error loading generate handler:', error);
    res.status(500).json({ error: 'Failed to load handler', details: error.message });
  }
});

app.all('/api/generate.js', async (req, res) => {
  try {
    const handler = await getHandler('generate');
    handler(req, res);
  } catch (error) {
    console.error('Error loading generate handler:', error);
    res.status(500).json({ error: 'Failed to load handler', details: error.message });
  }
});

// Route for /api/bitrot (Bitrot Island). GET reads the island; POST advances
// it one tick and streams progress.
app.all(['/api/bitrot', '/api/bitrot.js'], async (req, res) => {
  try {
    const handler = await getHandler('bitrot');
    await handler(req, res);
  } catch (error) {
    console.error('Error in bitrot handler:', error);
    if (!res.headersSent) res.status(500).json({ error: 'Failed to load handler', details: error.message });
  }
});

// Route for /api/unsplash (with and without .js extension)
app.all('/api/unsplash', async (req, res) => {
  try {
    console.log('Unsplash route hit with query:', req.query);
    console.log('Method:', req.method);
    
    const handler = await getHandler('unsplash');
    handler(req, res);
  } catch (error) {
    console.error('Error loading or executing unsplash handler:', error);
    console.error('Error stack:', error.stack);
    res.status(500).json({ 
      error: 'Failed to load handler',
      details: error.message 
    });
  }
});

app.all('/api/unsplash.js', async (req, res) => {
  try {
    console.log('Unsplash.js route hit with query:', req.query);
    console.log('Method:', req.method);
    
    const handler = await getHandler('unsplash');
    handler(req, res);
  } catch (error) {
    console.error('Error loading or executing unsplash handler:', error);
    console.error('Error stack:', error.stack);
    res.status(500).json({ 
      error: 'Failed to load handler',
      details: error.message 
    });
  }
});

// Route for /api/bug-chat (with and without .js extension)
app.all(['/api/bug-chat', '/api/bug-chat.js'], async (req, res) => {
  try {
    const handler = await getHandler('bug-chat');
    await handler(req, res);
  } catch (error) {
    console.error('Error loading bug-chat handler:', error);
    res.status(500).json({ error: 'Failed to load handler' });
  }
});

// Route for /api/near (Tree Swing's weather). There is no location here, so it answers that there is none.
app.all(['/api/near', '/api/near.js'], async (req, res) => {
  try {
    const handler = await getHandler('near');
    await handler(req, res);
  } catch (error) {
    console.error('Error loading near handler:', error);
    if (!res.headersSent) res.status(500).json({ error: 'Failed to load handler' });
  }
});

// ASCII City paints with several threads, which share memory, which a browser only allows a page served with these
// (city/render-workers.js; the live site's are in vercel.json).
app.get(['/ascii-city', '/ascii-city.html'], (req, res) => {
  res.set({ 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'credentialless' }).sendFile(path.resolve('ascii-city.html'));
});

// Static files go last so /api/*.js hits the handlers above instead of
// being served as source.
app.use(express.static('.'));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
}); 

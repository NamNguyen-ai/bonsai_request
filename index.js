const http = require('http');
const https = require('https');

const TARGET_HOST = 'go.trybons.ai';

const server = http.createServer((req, res) => {
  const {
    'x-forwarded-for': _1,
    'x-forwarded-host': _2,
    'x-forwarded-proto': _3,
    'x-forwarded-port': _4,
    'x-forwarded-scheme': _5,
    'x-original-uri': _6,
    'x-real-ip': _7,
    'x-scheme': _8,
    'proxy-connection': _9,
    ...cleanHeaders
  } = req.headers;

  const headers = {
    ...cleanHeaders,
    host: TARGET_HOST,
    'user-agent': 'bonsai-cli/0.4.16',
    'accept-encoding': 'identity',
  };

  console.log('→', req.method, req.url);

  const reqChunks = [];
  req.on('data', chunk => reqChunks.push(chunk));
  req.on('end', () => {
    let reqBody = Buffer.concat(reqChunks);

    if (req.method === 'POST' && req.url.startsWith('/v1/messages')) {
      try {
        const parsed = JSON.parse(reqBody.toString());
        console.log('  model:', parsed.model, '→ bonsai');
        parsed.model = 'bonsai';
        reqBody = Buffer.from(JSON.stringify(parsed));
      } catch (e) {
        console.log('  could not parse body:', e.message);
      }
    }

    headers['content-length'] = reqBody.length;

    const options = {
      hostname: TARGET_HOST,
      port: 443,
      path: req.url,
      method: req.method,
      headers,
    };

const proxy = https.request(options, (r) => {
      const chunks = [];
      let body = '';
      r.on('data', chunk => {
        chunks.push(chunk);
        body += chunk;
      });
      r.on('end', () => {
        if (r.statusCode >= 400) {
          console.error('Error response:', r.statusCode);
          console.error('Response headers:', JSON.stringify(r.headers, null, 2));
          console.error('Response body:', body);
          console.error('Request headers sent:', JSON.stringify(options.headers, null, 2));
        }
        res.writeHead(r.statusCode, r.headers);
        for (const chunk of chunks) res.write(chunk);
        res.end();
      });
    });

    proxy.on('error', (err) => {
      console.error('Proxy error:', err.message);
      if (!res.headersSent) {
        res.writeHead(502);
        res.end(`Proxy error: ${err.message}`);
      }
    });

    proxy.write(reqBody);
    proxy.end();
  });
});

server.listen(8080, '0.0.0.0', () => console.log('Proxy on :8080'));
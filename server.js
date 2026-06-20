const http = require('http');
const fs = require('fs');
const path = require('path');
const url = require('url');
const querystring = require('querystring');

const PORT = process.env.PORT || 3000;
const AUTH_PASSWORD = process.env.TECH_PASSWORD || 'Tech1234!';
const COOKIE_NAME = 'teamAuth';

function sendResponse(res, statusCode, content, contentType = 'text/html') {
  res.writeHead(statusCode, { 'Content-Type': contentType + '; charset=utf-8' });
  res.end(content);
}

function redirect(res, location, cookies = []) {
  const headers = { Location: location };
  if (cookies.length) headers['Set-Cookie'] = cookies;
  res.writeHead(302, headers);
  res.end();
}

function readFile(filePath) {
  return fs.promises.readFile(filePath, 'utf8');
}

function parseCookies(cookieHeader) {
  const cookies = {};
  if (!cookieHeader) return cookies;
  cookieHeader.split(';').forEach((cookie) => {
    const [name, ...rest] = cookie.trim().split('=');
    cookies[name] = rest.join('=');
  });
  return cookies;
}

function isAuthenticated(req) {
  const cookies = parseCookies(req.headers.cookie);
  return cookies[COOKIE_NAME] === '1';
}

function serveStaticFile(req, res, filePath, contentType) {
  fs.readFile(filePath, (err, data) => {
    if (err) {
      sendResponse(res, 404, '<h1>404 Not Found</h1>');
      return;
    }
    res.writeHead(200, { 'Content-Type': contentType + '; charset=utf-8' });
    res.end(data);
  });
}

async function handleRequest(req, res) {
  const parsedUrl = url.parse(req.url);
  const pathname = parsedUrl.pathname;

  if (pathname === '/styles.css') {
    return serveStaticFile(req, res, path.join(__dirname, 'styles.css'), 'text/css');
  }

  if (pathname === '/login' && req.method === 'GET') {
    if (isAuthenticated(req)) {
      return redirect(res, '/');
    }
    return sendResponse(res, 200, `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Login | Tech Access</title>
  <style>
    body { font-family: Inter, Arial, sans-serif; background: #070b18; color: #eef2ff; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; }
    .login-card { width: min(420px, 95vw); padding: 32px; border-radius: 24px; background: rgba(19, 24, 58, 0.95); box-shadow: 0 24px 80px rgba(7, 12, 31, 0.35); }
    h1 { margin: 0 0 16px; font-size: clamp(1.8rem, 2.4vw, 2.8rem); }
    label { display: block; margin: 18px 0 6px; font-size: 0.95rem; }
    input { width: 100%; padding: 14px 16px; border-radius: 14px; border: 1px solid #283146; background: #0f172a; color: #f8fafc; font-size: 1rem; }
    button { width: 100%; margin-top: 22px; padding: 14px; border: none; border-radius: 14px; background: #4f46e5; color: #fff; font-size: 1rem; cursor: pointer; }
    .hint { margin-top: 14px; font-size: 0.92rem; color: #94a3b8; }
  </style>
</head>
<body>
  <div class="login-card">
    <h1>Team Intro Login</h1>
    <form method="POST" action="/login">
      <label for="password">Enter your access password</label>
      <input id="password" name="password" type="password" placeholder="Password" required autocomplete="current-password" />
      <button type="submit">Continue</button>
    </form>
    <p class="hint">Your site is protected by Node.js authentication.</p>
  </div>
</body>
</html>`);
  }

  if (pathname === '/login' && req.method === 'POST') {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
    });
    req.on('end', () => {
      const form = querystring.parse(body);
      if (form.password === AUTH_PASSWORD) {
        return redirect(res, '/', [`${COOKIE_NAME}=1; HttpOnly; Path=/; Max-Age=3600`]);
      }
      return sendResponse(res, 401, `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Access Denied</title>
  <style>body { font-family: Inter, Arial, sans-serif; background: #070b18; color: #f8fafc; display: grid; place-items: center; min-height: 100vh; margin: 0; }</style>
</head>
<body>
  <div style="text-align:center; max-width:420px; padding:24px;">
    <h1>Access Denied</h1>
    <p>That password is not correct. Please try again.</p>
    <a href="/login" style="color:#a5b4fc;">Return to login</a>
  </div>
</body>
</html>`);
    });
    return;
  }

  if (!isAuthenticated(req)) {
    return redirect(res, '/login');
  }

  if (pathname === '/' || pathname === '/home') {
    const indexPath = path.join(__dirname, 'Index.html');
    return serveStaticFile(req, res, indexPath, 'text/html');
  }

  if (pathname === '/logout') {
    return redirect(res, '/login', [`${COOKIE_NAME}=; HttpOnly; Path=/; Max-Age=0`]);
  }

  return sendResponse(res, 404, '<h1>404 Not Found</h1>');
}

const server = http.createServer((req, res) => {
  handleRequest(req, res).catch((error) => {
    console.error(error);
    sendResponse(res, 500, '<h1>500 Internal Server Error</h1>');
  });
});

server.listen(PORT, () => {
  console.log(`Server is running at http://localhost:${PORT}`);
  console.log('Use /login to authenticate and access the protected site.');
});

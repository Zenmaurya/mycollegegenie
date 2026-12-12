<?php
// Serves the React app with this page's own <head> tags (title, description, share card, schema).
// Link-preview bots (WhatsApp, Reddit, X, LinkedIn) and most AI crawlers do not run JavaScript,
// so without this every shared link would show the homepage card.
// The tags come from the API (GET /api/seo/head); if it is slow or down, the plain index.html is served.

$api = 'https://api.mycollegegenie.in/api/seo/';
$path = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH);
if (!is_string($path) || $path === '') $path = '/';

function mcg_fetch($url, $ttl) {
  $file = sys_get_temp_dir() . '/mcg-seo-' . md5($url);
  if (is_file($file) && time() - filemtime($file) < $ttl) {
    $hit = json_decode((string)@file_get_contents($file), true);
    if (is_array($hit)) return $hit;
  }
  $ctx = stream_context_create(['http' => ['timeout' => 2, 'ignore_errors' => true, 'header' => "User-Agent: mcg-web\r\n"]]);
  $body = @file_get_contents($url, false, $ctx);
  $code = 0;
  if (isset($http_response_header[0]) && preg_match('/\s(\d{3})\s/', $http_response_header[0], $m)) $code = (int)$m[1];
  $out = [$code, $body === false ? '' : $body];
  if ($code === 200 || $code === 404) @file_put_contents($file, json_encode($out), LOCK_EX);
  return $out;
}

// Same-domain sitemap and full LLM text, so crawlers find them on mycollegegenie.in
if ($path === '/sitemap.xml' || $path === '/llms-full.txt') {
  [$code, $body] = mcg_fetch($api . ltrim($path, '/'), 3600);
  if ($code !== 200) { http_response_code(503); header('Retry-After: 600'); exit; }
  header('Content-Type: ' . ($path === '/sitemap.xml' ? 'application/xml' : 'text/plain') . '; charset=utf-8');
  header('Cache-Control: public, max-age=3600');
  echo $body;
  exit;
}

$html = file_get_contents(__DIR__ . '/index.html');
$open = '<!--mcg:head-->';
$close = '<!--/mcg:head-->';
[$code, $head] = mcg_fetch($api . 'head?path=' . rawurlencode(substr($path, 0, 300)), 300);
$a = strpos($html, $open);
$b = strpos($html, $close);
// only a real snippet (starts with <title>): an older API without this route answers 404 with an error page
if (($code === 200 || $code === 404) && strncmp($head, '<title>', 7) === 0 && $a !== false && $b > $a) {
  $html = substr($html, 0, $a + strlen($open)) . "\n    " . $head . "\n    " . substr($html, $b);
  http_response_code($code); // real 404 for missing content, so search engines drop it
}
header('Content-Type: text/html; charset=utf-8');
header('Cache-Control: no-cache, must-revalidate');
echo $html;

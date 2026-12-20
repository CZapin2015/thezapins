// Page paths on Pages are case-sensitive: /RSVP (as printed or typed) would
// miss rsvp.html and fall through to the home page. Send any page path with
// capitals to its lowercase form. Paths with a file extension (images etc.)
// are left alone, since their names can really contain capitals.
//
// Also keeps the staging/preview aliases (*.pages.dev) out of search engines
// so they can't compete with thezapins.com as duplicate content. _headers
// can't vary by host, so this middleware stamps the header instead.
export async function onRequest(context) {
  const url = new URL(context.request.url);
  const { pathname } = url;
  const lastSegment = pathname.slice(pathname.lastIndexOf('/') + 1);
  if (/[A-Z]/.test(pathname) && !lastSegment.includes('.')) {
    url.pathname = pathname.toLowerCase();
    return Response.redirect(url.toString(), 301);
  }

  const response = await context.next();
  if (url.hostname.endsWith('.pages.dev')) {
    const headers = new Headers(response.headers);
    headers.set('X-Robots-Tag', 'noindex, nofollow');
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  }
  return response;
}

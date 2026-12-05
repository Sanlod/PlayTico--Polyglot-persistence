function getCookie(request, cookieName) {
  const cookieHeader = request.headers.cookie;

  if (!cookieHeader) {
    return null;
  }

  const cookies = cookieHeader
    .split(";")
    .map((cookie) => cookie.trim());

  const matchingCookie = cookies.find((cookie) =>
    cookie.startsWith(`${cookieName}=`)
  );

  if (!matchingCookie) {
    return null;
  }

  const cookieValue = matchingCookie.slice(cookieName.length + 1);
  return decodeURIComponent(cookieValue);
}

module.exports = {
  getCookie,
};
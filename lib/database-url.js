// An unescaped @ in user info can send the driver to the wrong DNS name.
// Ignore @ in URI options, where it isn't an authority delimiter.
function hasExtraDelimiter(uri) {
  const authority = uri.split("://", 2)[1]?.split(/[/?#]/, 1)[0] || "";
  return authority.indexOf("@") !== authority.lastIndexOf("@");
}

module.exports = { hasExtraDelimiter };

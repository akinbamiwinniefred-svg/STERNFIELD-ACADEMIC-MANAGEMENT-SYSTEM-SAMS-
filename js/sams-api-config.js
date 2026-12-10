/* Backend-served SAMS pages use their own Flask origin. Opening HTML directly keeps preview mode. */
(function () {
  var served = window.location.protocol === "http:" || window.location.protocol === "https:";
  window.SAMS_CONFIG = {
    API_BASE_URL: served ? window.location.origin : "",
    LOCAL_PREVIEW: !served
  };
})();

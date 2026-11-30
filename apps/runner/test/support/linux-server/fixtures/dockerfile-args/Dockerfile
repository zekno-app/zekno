# The proof's app that reads a plain variable while it builds (T170;
# quickstart.md US11): the Dockerfile declares API_URL with ARG and writes it
# into the page busybox's httpd serves on 8080. The service also has NODE_ENV,
# which no ARG declares, so its build is never given it.
# The proof's helper gives the placeholder of FROM the fixtures' base by digest.
FROM @BASE@
ARG API_URL
RUN mkdir -p /app/www && echo "$API_URL" > /app/www/index.html
CMD ["httpd", "-f", "-p", "8080", "-h", "/app/www"]

# The proofs' web app (T168, T169): busybox's httpd on 8080, and the time
# written to /data/ticks every second, so a proof sees that it keeps running.
# The proof's helper gives the placeholder of FROM the fixtures' base by digest.
FROM @BASE@
COPY . /app
CMD ["/bin/sh", "/app/start.sh"]

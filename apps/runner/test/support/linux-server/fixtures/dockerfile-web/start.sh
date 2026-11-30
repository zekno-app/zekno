mkdir -p /data
(while true; do date +%s >> /data/ticks; sleep 1; done) &
exec httpd -f -p 8080 -h /app/www

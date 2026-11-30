# A build whose step fails (T169): the proof writes this Dockerfile over the
# app's for the deploy that fails, and the app keeps running the one before.
FROM @BASE@
RUN echo zekno-proof failing step && exit 3

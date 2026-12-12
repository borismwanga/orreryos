# Orrery Control: page + Go service in one small image. Build context = repository root (see compose.yaml).
FROM node:22-alpine AS web
WORKDIR /src
COPY design-system/dist design-system/dist
COPY design-system/fonts design-system/fonts
COPY web/package.json web/package-lock.json web/tsconfig.base.json web/
COPY web/packages web/packages
COPY web/apps/control web/apps/control
COPY web/apps/homepage/package.json web/apps/homepage/package.json
RUN cd web && npm ci --no-audit --no-fund && npm run build:control

FROM golang:1.24-alpine AS go
WORKDIR /src
COPY server/control/go.mod server/control/*.go ./
RUN CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o /out/orrery-control .

FROM alpine:3.20
# openssh-client: power actions on PCs (machines.go). uid 1000 owns the PC keys on jupiter (/opt/orrery-control/ssh)
RUN apk add --no-cache ca-certificates openssh-client && adduser -D -H -u 1000 orrery
COPY --from=go /out/orrery-control /app/orrery-control
COPY --from=web /src/web/apps/control/dist /app/ui
USER orrery
EXPOSE 8080
ENTRYPOINT ["/app/orrery-control", "-ui", "/app/ui", "-env", "/app/.env"]

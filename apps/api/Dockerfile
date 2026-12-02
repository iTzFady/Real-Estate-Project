FROM node:22-bookworm-slim AS dependencies
WORKDIR /srv/app
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/package.json
COPY apps/mobile/package.json apps/mobile/package.json
RUN npm ci --omit=dev --workspace @real-estate/api --include-workspace-root=false && npm cache clean --force

FROM node:22-bookworm-slim
ENV NODE_ENV=production PORT=3000 UPLOAD_DIR=/srv/uploads
WORKDIR /srv/app
COPY --from=dependencies /srv/app/node_modules ./node_modules
COPY --from=dependencies /srv/app/package.json ./package.json
COPY --chown=node:node apps/api ./apps/api
RUN mkdir -p /srv/uploads && chown node:node /srv/uploads
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/health',{signal:AbortSignal.timeout(3000)}).then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "apps/api/server.js"]

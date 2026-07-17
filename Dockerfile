FROM nginx:alpine

# Copy pre-built static files (run `npm run build` locally before building this image)
COPY build/ /usr/share/nginx/html/

# Copy nginx config
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]

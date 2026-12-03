// vite.config.js
import { defineConfig } from "file:///Y:/vt_factorypulse-partnerportal/Partner%20Portal/sales_portal/node_modules/vite/dist/node/index.js";
import react from "file:///Z:/vt_factorypulse-partnerportal/Partner%20Portal/sales_portal/node_modules/@vitejs/plugin-react/dist/index.mjs";
var vite_config_default = defineConfig({
  plugins: [react()],
  server: {
    port: 3774,
    host: "0.0.0.0",
    allowedHosts: true
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          "react-vendor": ["react", "react-dom", "react-router-dom"],
          "query-vendor": ["@tanstack/react-query"],
          "recharts-vendor": ["recharts"],
          "date-vendor": ["date-fns"],
          "leaflet-vendor": ["leaflet"]
        }
      }
    }
  }
});
export {
  vite_config_default as default
};
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsidml0ZS5jb25maWcuanMiXSwKICAic291cmNlc0NvbnRlbnQiOiBbImNvbnN0IF9fdml0ZV9pbmplY3RlZF9vcmlnaW5hbF9kaXJuYW1lID0gXCJZOlxcXFx2dF9mYWN0b3J5cHVsc2UtcGFydG5lcnBvcnRhbFxcXFxQYXJ0bmVyIFBvcnRhbFxcXFxzYWxlc19wb3J0YWxcIjtjb25zdCBfX3ZpdGVfaW5qZWN0ZWRfb3JpZ2luYWxfZmlsZW5hbWUgPSBcIlk6XFxcXHZ0X2ZhY3RvcnlwdWxzZS1wYXJ0bmVycG9ydGFsXFxcXFBhcnRuZXIgUG9ydGFsXFxcXHNhbGVzX3BvcnRhbFxcXFx2aXRlLmNvbmZpZy5qc1wiO2NvbnN0IF9fdml0ZV9pbmplY3RlZF9vcmlnaW5hbF9pbXBvcnRfbWV0YV91cmwgPSBcImZpbGU6Ly8vWTovdnRfZmFjdG9yeXB1bHNlLXBhcnRuZXJwb3J0YWwvUGFydG5lciUyMFBvcnRhbC9zYWxlc19wb3J0YWwvdml0ZS5jb25maWcuanNcIjtpbXBvcnQgeyBkZWZpbmVDb25maWcgfSBmcm9tICd2aXRlJztcclxuaW1wb3J0IHJlYWN0IGZyb20gJ0B2aXRlanMvcGx1Z2luLXJlYWN0JztcclxuXHJcbmV4cG9ydCBkZWZhdWx0IGRlZmluZUNvbmZpZyh7XHJcbiAgcGx1Z2luczogW3JlYWN0KCldLFxyXG4gIHNlcnZlcjoge1xyXG4gICAgcG9ydDogICAgICAgICAzNzc0LFxyXG4gICAgaG9zdDogICAgICAgICAnMC4wLjAuMCcsXHJcbiAgICBhbGxvd2VkSG9zdHM6IHRydWUsXHJcbiAgfSxcclxuICBidWlsZDoge1xyXG4gICAgcm9sbHVwT3B0aW9uczoge1xyXG4gICAgICBvdXRwdXQ6IHtcclxuICAgICAgICBtYW51YWxDaHVua3M6IHtcclxuICAgICAgICAgICdyZWFjdC12ZW5kb3InOiAgICBbJ3JlYWN0JywgJ3JlYWN0LWRvbScsICdyZWFjdC1yb3V0ZXItZG9tJ10sXHJcbiAgICAgICAgICAncXVlcnktdmVuZG9yJzogICAgWydAdGFuc3RhY2svcmVhY3QtcXVlcnknXSxcclxuICAgICAgICAgICdyZWNoYXJ0cy12ZW5kb3InOiBbJ3JlY2hhcnRzJ10sXHJcbiAgICAgICAgICAnZGF0ZS12ZW5kb3InOiAgICAgWydkYXRlLWZucyddLFxyXG4gICAgICAgICAgJ2xlYWZsZXQtdmVuZG9yJzogIFsnbGVhZmxldCddLFxyXG4gICAgICAgIH0sXHJcbiAgICAgIH0sXHJcbiAgICB9LFxyXG4gIH0sXHJcbn0pO1xyXG4iXSwKICAibWFwcGluZ3MiOiAiO0FBQWdYLFNBQVMsb0JBQW9CO0FBQzdZLE9BQU8sV0FBVztBQUVsQixJQUFPLHNCQUFRLGFBQWE7QUFBQSxFQUMxQixTQUFTLENBQUMsTUFBTSxDQUFDO0FBQUEsRUFDakIsUUFBUTtBQUFBLElBQ04sTUFBYztBQUFBLElBQ2QsTUFBYztBQUFBLElBQ2QsY0FBYztBQUFBLEVBQ2hCO0FBQUEsRUFDQSxPQUFPO0FBQUEsSUFDTCxlQUFlO0FBQUEsTUFDYixRQUFRO0FBQUEsUUFDTixjQUFjO0FBQUEsVUFDWixnQkFBbUIsQ0FBQyxTQUFTLGFBQWEsa0JBQWtCO0FBQUEsVUFDNUQsZ0JBQW1CLENBQUMsdUJBQXVCO0FBQUEsVUFDM0MsbUJBQW1CLENBQUMsVUFBVTtBQUFBLFVBQzlCLGVBQW1CLENBQUMsVUFBVTtBQUFBLFVBQzlCLGtCQUFtQixDQUFDLFNBQVM7QUFBQSxRQUMvQjtBQUFBLE1BQ0Y7QUFBQSxJQUNGO0FBQUEsRUFDRjtBQUNGLENBQUM7IiwKICAibmFtZXMiOiBbXQp9Cg==

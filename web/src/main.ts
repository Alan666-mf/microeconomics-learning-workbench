import { createApp } from "vue";
import { createPinia } from "pinia";
import App from "./App.vue";
import router from "./router";
import { useAuthStore } from "./stores/auth";
import { useProgressStore } from "./stores/progress";
import "katex/dist/katex.min.css";
import "./styles/main.css";

async function bootstrap() {
  const app = createApp(App);
  const pinia = createPinia();
  app.use(pinia).use(router);
  const auth = useAuthStore(pinia);
  await auth.restore();
  if (auth.isAuthenticated) {
    await useProgressStore(pinia).loadServerMastery();
  }
  app.mount("#app");
}

void bootstrap();

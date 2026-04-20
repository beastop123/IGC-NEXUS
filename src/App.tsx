import React from "react";
import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Layout } from "@/src/components/layout";
import Login from "@/src/pages/login";
import Dashboard from "@/src/pages/dashboard";
import Matches from "@/src/pages/matches";
import UploadMatch from "@/src/pages/upload";
import PlayerProfile from "@/src/pages/players";
import Archives from "@/src/pages/archives";
import Compare from "@/src/pages/compare";
import NotFound from "@/src/pages/not-found";

import { AuthProvider } from "@/src/components/auth-provider";

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } },
});

function ProtectedRoute({ component: Component }: { component: React.ComponentType }) {
  return (
    <Layout>
      <Component />
    </Layout>
  );
}

function Router() {
  return (
    <Switch>
      <Route path="/login" component={Login} />
      <Route path="/">
        <ProtectedRoute component={Dashboard} />
      </Route>
      <Route path="/matches">
        <ProtectedRoute component={Matches} />
      </Route>
      <Route path="/upload">
        <ProtectedRoute component={UploadMatch} />
      </Route>
      <Route path="/players/:id">
        <ProtectedRoute component={PlayerProfile} />
      </Route>
      <Route path="/compare">
        <ProtectedRoute component={Compare} />
      </Route>
      <Route path="/archives">
        <ProtectedRoute component={Archives} />
      </Route>
      <Route component={NotFound} />
    </Switch>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <WouterRouter>
          <Router />
        </WouterRouter>
      </AuthProvider>
    </QueryClientProvider>
  );
}

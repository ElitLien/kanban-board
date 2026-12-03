import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import type { FormEvent } from "react";
import { api } from "../../api/client";
import { ApiError } from "../../api/errors";
import { refreshStore, tokenStore } from "../../api/tokenStore";
import type { AuthResult, Credentials, RegisterCredentials } from "../../api/types";
import { toast } from "../../components/Toast/toastStore";
import "./style.scss";

function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [registerForm, setRegisterForm] = useState<boolean>(false);
  const [registrationName, setRegisterName] = useState<string>("");
  const [registrationEmail, setRegisterEmail] = useState<string>("");
  const [registrationPass, setRegisterPass] = useState<string>("");
  const [registrationPassConfirm, setRegisterPassConfirm] = useState<string>("");

  const login = useMutation({
    mutationFn: (creds: Credentials) => api.post<AuthResult>("/auth/login", creds),

    onSuccess: (data) => {
      refreshStore.set(data.refreshToken);
      tokenStore.set(data.accessToken);

      toast.success(`Welcome, ${data.user.name}!`, "You have signed in successfully.");
    },
    onError: (error) => {
      toast.error("Unauthorized", error.message);
    }
  });

  const register = useMutation({
    mutationFn: (creds: RegisterCredentials) => api.post<AuthResult>("/auth/register", creds),

    onSuccess: (data) => {
      refreshStore.set(data.refreshToken);
      tokenStore.set(data.accessToken);

      toast.success(`Welcome, ${data.user.name}!`, "Account created, you are signed in.");
    },
    onError: (error) => {
      toast.error("Unauthorized", error.message);
    }
  });

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    login.mutate({ email, password });
  };

  const onRegisterSubmit = (event: FormEvent) => {
    event.preventDefault();
    if(registrationPass !== registrationPassConfirm) {
      toast.error("Password error", "You entered different passwords!");
      return;
    }
    register.mutate({ email: registrationEmail, name: registrationName, password: registrationPass });
  };

  const enterToRegister = () => {
    setEmail("");
    setPassword("");
    setRegisterForm(true);
  };

  const enterToLogin = () => {
    setRegisterName("");
    setRegisterEmail("");
    setRegisterPass("");
    setRegisterPassConfirm("");
    setRegisterForm(false);
  };

  if(!registerForm) {
    return (
      <form className="login-main" onSubmit={onSubmit}>
        <h1>Sign in</h1>

        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          autoComplete="email"
          required
        />

        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Password"
          autoComplete="current-password"
          required
        />

        <button type="submit" disabled={login.isPending}>
          {login.isPending ? "Signing in…" : "Sign in"}
        </button>

        <div className="registration-text">No account? <span onClick={() => enterToRegister()}>Register</span></div>

        {login.isError && (
          <p className="login-error" role="alert">
            {login.error instanceof ApiError
              ? login.error.message
              : "Could not reach the server"}
          </p>
        )}
      </form>
    );
  } else {
    return (
      <form className="login-main" onSubmit={onRegisterSubmit}>
        <h1>Registration</h1>

        <input
          type="text"
          value={registrationName}
          onChange={(e) => setRegisterName(e.target.value)}
          placeholder="Your name"
          autoComplete="name"
          required
        />

        <input
          type="email"
          value={registrationEmail}
          onChange={(e) => setRegisterEmail(e.target.value)}
          placeholder="you@example.com"
          autoComplete="email"
          required
        />

        <input
          type="password"
          value={registrationPass}
          onChange={(e) => setRegisterPass(e.target.value)}
          placeholder="Password"
          autoComplete="password"
          required
        />

        <input
          type="password"
          value={registrationPassConfirm}
          onChange={(e) => setRegisterPassConfirm(e.target.value)}
          placeholder="Confirm password"
          autoComplete="confirm-password"
          required
        />

        <button type="submit" disabled={register.isPending}>
          {register.isPending ? "Registered…" : "Register"}
        </button>

        <div className="registration-text">You already have account? <span onClick={() => enterToLogin()}>Login</span></div>

      </form>
    )
  }
}

export default Login;

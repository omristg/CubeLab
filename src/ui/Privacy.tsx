export function Privacy() {
  return (
    <main className="settings guide">
      <h1>Privacy</h1>
      <section>
        <h2>Without an account</h2>
        <p>Your data stays in this browser. CubeLab does not receive it and uses no ads or analytics.</p>
      </section>
      <section>
        <h2>With an account</h2>
        <ul>
          <li>Google signs you in. CubeLab never sees your password.</li>
          <li>Firebase, a Google service, keeps your name, email address and profile picture address for the sign-in.</li>
          <li>It also stores your ratings, selected cases, saved selections, own algorithms, solves, settings and library links with their notes.</li>
          <li>PDF files and the history of builds are not uploaded.</li>
          <li>Other users cannot open your data. The owner of the CubeLab project can technically see it.</li>
        </ul>
      </section>
      <section>
        <h2>Other services</h2>
        <ul>
          <li>Opening a video loads it from YouTube, which applies its own privacy terms.</li>
          <li>The account features load code from Google, including reCAPTCHA, which checks that requests come from CubeLab and not from a bot.</li>
        </ul>
      </section>
      <section>
        <h2>Deleting your data</h2>
        <p>In <a href="#/settings">Settings</a>, Delete account removes the account and what is stored in it. Data on a device is removed with Sign out and remove data, or by clearing the site data in the browser.</p>
      </section>
    </main>
  )
}

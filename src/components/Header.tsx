function Header() {
  return (
    <header className="app-header">
      <div>
        <h1>避難所運営支援システム</h1>

        <p className="app-header-description">
          避難所・避難者・物資・災害情報の一元管理
        </p>
      </div>

      <span className="app-header-role">
        運営者向け
      </span>
    </header>
  );
}

export default Header;
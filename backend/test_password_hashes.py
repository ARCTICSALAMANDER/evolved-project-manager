import bcrypt

from app.db.crud import verify_password


def test_verify_password_accepts_a_valid_matching_bcrypt_hash():
    password = "correct horse battery staple"
    password_hash = bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")

    assert verify_password(password, password_hash)
    assert not verify_password("different password", password_hash)


def test_verify_password_rejects_missing_or_malformed_hashes_without_raising():
    assert not verify_password("password", None)
    assert not verify_password("password", "")
    assert not verify_password("password", "not-a-bcrypt-hash")

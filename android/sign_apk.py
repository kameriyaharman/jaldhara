#!/usr/bin/env python3
"""Sign an aligned, unsigned APK with APK Signature Scheme v2 (RSA-2048 / SHA-256).

Usage:
  sign_apk.py keygen  KEYDIR                 # once: creates key.pem + cert.der (KEEP THEM SAFE, never commit)
  sign_apk.py sign    KEYDIR in.apk out.apk  # every build

Android 7+ (minSdk 24) only needs the v2 signature. Needs: pip install cryptography
"""
import hashlib
import struct
import sys
import datetime
from pathlib import Path

from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import padding, rsa
from cryptography.x509.oid import NameOID

V2_ID = 0x7109871A
ALG_RSA_PKCS1_SHA256 = 0x0103
MAGIC = b"APK Sig Block 42"
CHUNK = 1024 * 1024


def lp(b: bytes) -> bytes:  # uint32 length-prefixed
    return struct.pack("<I", len(b)) + b


def keygen(d: Path):
    d.mkdir(parents=True, exist_ok=True)
    key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    name = x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, "Jaldhara Borewells & Pump"),
                      x509.NameAttribute(NameOID.COUNTRY_NAME, "IN")])
    now = datetime.datetime(2026, 1, 1)
    cert = (x509.CertificateBuilder().subject_name(name).issuer_name(name).public_key(key.public_key())
            .serial_number(x509.random_serial_number()).not_valid_before(now)
            .not_valid_after(now + datetime.timedelta(days=365 * 40)).sign(key, hashes.SHA256()))
    (d / "key.pem").write_bytes(key.private_bytes(serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8,
                                                  serialization.NoEncryption()))
    (d / "cert.der").write_bytes(cert.public_bytes(serialization.Encoding.DER))
    print("key written to", d)


def find_eocd(data: bytes) -> int:
    for i in range(len(data) - 22, max(-1, len(data) - 22 - 65536), -1):
        if data[i:i + 4] == b"PK\x05\x06":
            return i
    raise SystemExit("not a zip")


def chunked_digest(sections) -> bytes:
    digests = []
    for sec in sections:
        for o in range(0, len(sec), CHUNK):
            c = sec[o:o + CHUNK]
            digests.append(hashlib.sha256(b"\xa5" + struct.pack("<I", len(c)) + c).digest())
    return hashlib.sha256(b"\x5a" + struct.pack("<I", len(digests)) + b"".join(digests)).digest()


def sign(d: Path, src: Path, dst: Path):
    key = serialization.load_pem_private_key((d / "key.pem").read_bytes(), None)
    cert = (d / "cert.der").read_bytes()
    pub = key.public_key().public_bytes(serialization.Encoding.DER, serialization.PublicFormat.SubjectPublicKeyInfo)
    data = src.read_bytes()
    eocd = find_eocd(data)
    cd_size, cd_off = struct.unpack("<II", data[eocd + 12:eocd + 20])
    if data[cd_off - 16:cd_off] == MAGIC:
        raise SystemExit("APK is already signed (v2). Give the unsigned APK.")
    entries, cd, eocd_b = data[:cd_off], data[cd_off:cd_off + cd_size], data[eocd:]

    digest = chunked_digest([entries, cd, eocd_b])  # EOCD's CD offset already = start of signing block
    signed_data = (lp(lp(struct.pack("<I", ALG_RSA_PKCS1_SHA256) + lp(digest)))  # digests
                   + lp(lp(cert))                                                 # certificates
                   + lp(b""))                                                     # additional attributes
    sig = key.sign(signed_data, padding.PKCS1v15(), hashes.SHA256())
    signer = lp(signed_data) + lp(lp(struct.pack("<I", ALG_RSA_PKCS1_SHA256) + lp(sig))) + lp(pub)
    v2_value = lp(lp(signer))

    pair = struct.pack("<Q", 4 + len(v2_value)) + struct.pack("<I", V2_ID) + v2_value
    size = len(pair) + 8 + 16  # pairs + trailing size + magic
    block = struct.pack("<Q", size) + pair + struct.pack("<Q", size) + MAGIC

    new_eocd = bytearray(eocd_b)
    struct.pack_into("<I", new_eocd, 16, cd_off + len(block))
    dst.write_bytes(entries + block + cd + bytes(new_eocd))
    print("signed:", dst, "| cert sha256:", hashlib.sha256(cert).hexdigest())


if __name__ == "__main__":
    if len(sys.argv) == 3 and sys.argv[1] == "keygen":
        keygen(Path(sys.argv[2]))
    elif len(sys.argv) == 5 and sys.argv[1] == "sign":
        sign(Path(sys.argv[2]), Path(sys.argv[3]), Path(sys.argv[4]))
    else:
        print(__doc__)

package com.ittools.ai;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import java.io.IOException;
import java.nio.ByteBuffer;
import java.nio.channels.FileChannel;
import java.nio.channels.FileLock;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardOpenOption;
import java.nio.file.attribute.PosixFilePermissions;
import java.security.GeneralSecurityException;
import java.security.SecureRandom;
import java.util.Base64;

@Component
class TeacherAiKeyStore {
    private static final int KEY_BYTES = 16;
    private static final int NONCE_BYTES = 12;
    private final Path keyFile;
    private final SecureRandom random = new SecureRandom();

    TeacherAiKeyStore(@Value("${ITTOOLS_AI_KEYSTORE_PATH:data/ai-teacher.key}") String path) {
        keyFile = Paths.get(path).toAbsolutePath().normalize();
    }

    String encrypt(long teacher, String baseUrl, String personalKey) {
        byte[] nonce = new byte[NONCE_BYTES];
        random.nextBytes(nonce);
        try {
            byte[] cipherText = cipher(Cipher.ENCRYPT_MODE, teacher, baseUrl, nonce, true)
                    .doFinal(personalKey.getBytes(StandardCharsets.UTF_8));
            return Base64.getEncoder().encodeToString(ByteBuffer.allocate(nonce.length + cipherText.length)
                    .put(nonce).put(cipherText).array());
        } catch (GeneralSecurityException | IOException e) {
            throw new IllegalStateException("无法加密个人 API Key，请联系服务器管理员检查密钥文件权限");
        }
    }

    String decrypt(long teacher, String baseUrl, String encrypted) {
        try {
            ByteBuffer stored = ByteBuffer.wrap(Base64.getDecoder().decode(encrypted));
            if (stored.remaining() <= NONCE_BYTES) throw new IllegalArgumentException();
            byte[] nonce = new byte[NONCE_BYTES];
            stored.get(nonce);
            byte[] data = new byte[stored.remaining()];
            stored.get(data);
            return new String(cipher(Cipher.DECRYPT_MODE, teacher, baseUrl, nonce, false).doFinal(data), StandardCharsets.UTF_8);
        } catch (GeneralSecurityException | IOException | IllegalArgumentException e) {
            throw new IllegalStateException("无法解密个人 API Key，请重新保存 Key 或联系服务器管理员恢复密钥文件");
        }
    }

    private Cipher cipher(int mode, long teacher, String baseUrl, byte[] nonce, boolean create)
            throws GeneralSecurityException, IOException {
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(mode, new SecretKeySpec(masterKey(create), "AES"), new GCMParameterSpec(128, nonce));
        cipher.updateAAD((teacher + "\n" + baseUrl).getBytes(StandardCharsets.UTF_8));
        return cipher;
    }

    private synchronized byte[] masterKey(boolean create) throws IOException {
        if (create) Files.createDirectories(keyFile.getParent());
        if (create && !Files.exists(keyFile)) {
            try {
                if (Files.getFileStore(keyFile.getParent()).supportsFileAttributeView("posix")) {
                    Files.createFile(keyFile, PosixFilePermissions.asFileAttribute(PosixFilePermissions.fromString("rw-------")));
                } else {
                    Files.createFile(keyFile);
                }
            } catch (java.nio.file.FileAlreadyExistsException ignored) {
                // 另一个进程刚创建文件，锁定后读取同一把密钥。
            }
        }
        try (FileChannel file = FileChannel.open(keyFile, StandardOpenOption.READ, StandardOpenOption.WRITE);
             FileLock ignored = file.lock()) {
            long size = file.size();
            if (size == 0 && create) {
                byte[] key = new byte[KEY_BYTES];
                random.nextBytes(key);
                ByteBuffer bytes = ByteBuffer.wrap(key);
                while (bytes.hasRemaining()) file.write(bytes);
                file.force(true);
                return key;
            }
            if (size != KEY_BYTES) throw new IOException("Invalid AI key file");
            ByteBuffer bytes = ByteBuffer.allocate(KEY_BYTES);
            while (bytes.hasRemaining()) {
                if (file.read(bytes) < 0) throw new IOException("Incomplete AI key file");
            }
            return bytes.array();
        }
    }
}

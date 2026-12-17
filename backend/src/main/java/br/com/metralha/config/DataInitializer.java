package br.com.metralha.config;

import br.com.metralha.domain.entity.User;
import br.com.metralha.domain.enums.UserRole;
import br.com.metralha.repository.UserRepository;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

@Component
public class DataInitializer implements CommandLineRunner {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    public DataInitializer(UserRepository userRepository, PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    public void run(String... args) {
        createUserIfAbsent(
                "Diretoria Metralha",
                "diretoria@atleticametralha.com.br",
                "Metralha@2026",
                UserRole.ADMIN,
                "202600001"
        );
        createUserIfAbsent(
                "Acadêmico Medicina UFMT",
                "aluno@ufmt.br",
                "Aluno@2026",
                UserRole.STUDENT,
                "202411500"
        );
    }

    private void createUserIfAbsent(String name, String email, String rawPassword, UserRole role, String ra) {
        if (userRepository.existsByEmailIgnoreCase(email)) {
            return;
        }
        User user = new User();
        user.setName(name);
        user.setEmail(email);
        user.setPasswordHash(passwordEncoder.encode(rawPassword));
        user.setRole(role);
        user.setRa(ra);
        userRepository.save(user);
    }
}

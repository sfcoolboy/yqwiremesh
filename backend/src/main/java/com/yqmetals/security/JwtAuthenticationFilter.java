package com.yqmetals.security;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.yqmetals.entity.Role;
import com.yqmetals.entity.User;
import com.yqmetals.mapper.UserMapper;
import com.yqmetals.service.RoleService;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.lang.NonNull;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.ArrayList;
import java.util.List;

/**
 * 每次请求按当前用户重新加载角色与权限：
 * 1) 权限变更即时生效（不依赖 JWT 里的旧角色）；
 * 2) token_version 变化（改角色/改密码/停用）后旧 token 立即失效。
 */
@Component
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    private final JwtUtils jwtUtils;
    private final UserMapper userMapper;
    private final RoleService roleService;

    public JwtAuthenticationFilter(JwtUtils jwtUtils, UserMapper userMapper, RoleService roleService) {
        this.jwtUtils = jwtUtils;
        this.userMapper = userMapper;
        this.roleService = roleService;
    }

    @Override
    protected void doFilterInternal(@NonNull HttpServletRequest request,
                                    @NonNull HttpServletResponse response,
                                    @NonNull FilterChain filterChain)
            throws ServletException, IOException {
        String header = request.getHeader("Authorization");
        if (header != null && header.startsWith("Bearer ")) {
            String token = header.substring(7);
            if (jwtUtils.validateToken(token)) {
                String username = jwtUtils.getUsernameFromToken(token);
                User user = userMapper.selectOne(new LambdaQueryWrapper<User>()
                        .eq(User::getUsername, username)
                        .last("LIMIT 1"));
                if (user != null
                        && !Boolean.TRUE.equals(user.getDeleted())
                        && Boolean.TRUE.equals(user.getActive())) {
                    int currentVersion = user.getTokenVersion() == null ? 0 : user.getTokenVersion();
                    Integer tokenVersion = jwtUtils.getTokenVersion(token);
                    if (tokenVersion == null || tokenVersion == currentVersion) {
                        Role role = roleService.getEffectiveRole(user.getRoleId(), user.getRole());
                        List<String> permissions = role != null
                                ? roleService.findPermissionCodes(role.getId())
                                : List.of();
                        List<SimpleGrantedAuthority> authorities = new ArrayList<>();
                        if (role != null) {
                            authorities.add(new SimpleGrantedAuthority("ROLE_" + role.getRoleCode()));
                        }
                        for (String permission : permissions) {
                            authorities.add(new SimpleGrantedAuthority(permission));
                        }
                        UsernamePasswordAuthenticationToken auth =
                                new UsernamePasswordAuthenticationToken(username, null, authorities);
                        SecurityContextHolder.getContext().setAuthentication(auth);
                    }
                }
            }
        }
        filterChain.doFilter(request, response);
    }

    /** 便捷方法：当前登录用户（用户名）。 */
    public static String currentUsername() {
        var auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.isAuthenticated() && !"anonymousUser".equals(auth.getName())) {
            return auth.getName();
        }
        return null;
    }
}
